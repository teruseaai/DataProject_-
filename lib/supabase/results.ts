// 결과 읽기: 내 답안(단계 25), 순위표(단계 26) — 서버 전용
// 근거: DESIGN 6.9(내 답안, 정답 공개 시각 전에는 정답을 보내지 않음), DESIGN 6.10(순위표), DESIGN 2절(정답 공개 시각 = ends_at + 5분),
//       R-SC-3~7, R-LB-1~5
// - 내 답안은 항상 contest_id + player_id(로그인한 사용자)로 찾는다. 남의 답안은 읽지 않는다.
// - 정답(correct_choice)은 공개 시각이 지났을 때만 읽는다.
// - 순위표는 display_name, 점수, 걸린 시간만 돌려준다. 이메일과 user_id는 돌려주지 않는다.
import 'server-only'

import { createAdminClient } from './admin'
import { elapsedSeconds, rankEntries, type RankedEntry } from '../rank'

export const REVEAL_DELAY_MS = 5 * 60 * 1000 // 정답 공개 = 종료 시각 + 제한 시간 5분

export function isRevealed(endsAt: string, nowMs: number): boolean {
  return nowMs >= new Date(endsAt).getTime() + REVEAL_DELAY_MS
}

// ---- 단계 25: 내 답안 ----

export type MyResult = {
  id: string
  submitted_at: string | null
  score: number | null
  is_late: boolean
  question_order: string[]
}

export async function getMyResult(contestId: string, userId: string): Promise<MyResult | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_attempts')
    .select('id, submitted_at, score, is_late, question_order')
    .eq('contest_id', contestId)
    .eq('player_id', userId)
    .maybeSingle()
  if (error) throw new Error('응시를 읽지 못했습니다.')
  return (data as MyResult | null) ?? null
}

// 내가 고른 답(섞기 전 번호). attemptId는 getMyResult로 찾은 내 응시의 id만 넘긴다.
export async function getMyChoices(attemptId: string): Promise<Map<string, number>> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_responses')
    .select('question_id, choice')
    .eq('attempt_id', attemptId)
  if (error) throw new Error('답안을 읽지 못했습니다.')
  const map = new Map<string, number>()
  for (const r of (data ?? []) as { question_id: string; choice: number }[]) map.set(r.question_id, r.choice)
  return map
}

// 문항 글. withCorrect가 true(공개 뒤)일 때만 correct_choice를 SELECT한다.
export async function getQuestionsForResult(
  contestId: string,
  ids: string[],
  withCorrect: boolean,
): Promise<Map<string, { body: string; choices: string[]; correct: number | null }>> {
  const map = new Map<string, { body: string; choices: string[]; correct: number | null }>()
  if (ids.length === 0) return map
  const admin = createAdminClient()

  // 열 목록은 경우마다 고정된 글자로 따로 쓴다. supabase-js가 이 글자를 읽어 결과 타입을 만들기 때문이다.
  if (withCorrect) {
    // 공개 뒤에만: correct_choice를 읽는다.
    const { data, error } = await admin
      .from('qz_questions')
      .select('id, body, choices, correct_choice')
      .eq('contest_id', contestId)
      .in('id', ids)
    if (error) throw new Error('문항을 읽지 못했습니다.')
    for (const r of data ?? []) {
      map.set(String(r.id), {
        body: String(r.body),
        choices: Array.isArray(r.choices) ? r.choices.map(String) : [],
        correct: typeof r.correct_choice === 'number' ? r.correct_choice : null,
      })
    }
    return map
  }

  // 공개 전: correct_choice를 열 목록에 넣지 않는다(DB에서 읽지도 않음).
  const { data, error } = await admin
    .from('qz_questions')
    .select('id, body, choices')
    .eq('contest_id', contestId)
    .in('id', ids)
  if (error) throw new Error('문항을 읽지 못했습니다.')
  for (const r of data ?? []) {
    map.set(String(r.id), {
      body: String(r.body),
      choices: Array.isArray(r.choices) ? r.choices.map(String) : [],
      correct: null,
    })
  }
  return map
}

// ---- 단계 26: 순위표 ----

// 대상: submitted_at IS NOT NULL AND is_late = false (R-LB-1)
export async function getLeaderboard(contestId: string): Promise<RankedEntry[]> {
  const admin = createAdminClient()
  const { data: attempts, error } = await admin
    .from('qz_attempts')
    .select('player_id, started_at, submitted_at, score')
    .eq('contest_id', contestId)
    .eq('is_late', false)
    .not('submitted_at', 'is', null)
  if (error) throw new Error('순위표를 읽지 못했습니다.')

  const rows = (attempts ?? []) as { player_id: string; started_at: string; submitted_at: string; score: number | null }[]
  if (rows.length === 0) return []

  // 이름: display_name만 읽는다(이메일은 qz_profiles에 없고, auth.users도 읽지 않는다).
  const { data: profiles, error: pErr } = await admin
    .from('qz_profiles')
    .select('user_id, display_name')
    .in(
      'user_id',
      rows.map((r) => r.player_id),
    )
  if (pErr) throw new Error('순위표 이름을 읽지 못했습니다.')
  const names = new Map<string, string>()
  for (const p of (profiles ?? []) as { user_id: string; display_name: string }[]) names.set(p.user_id, p.display_name)

  // 여기서 user_id를 버리고 이름·점수·걸린 시간만 남긴다.
  return rankEntries(
    rows.map((r) => ({
      name: names.get(r.player_id) ?? '',
      score: typeof r.score === 'number' ? r.score : 0,
      elapsed: elapsedSeconds(r.started_at, r.submitted_at),
    })),
  )
}
