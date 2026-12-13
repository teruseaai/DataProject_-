// 응시 쓰기: 화면 이탈 기록(단계 23), 제출·채점(단계 24) — 서버 전용
// 근거: DESIGN 6.7-2(이탈 1회씩, 자기 응시·미제출일 때만, 값을 직접 정하는 요청은 받지 않음),
//       DESIGN 6.8(제출: 자기 응시, submitted_at이 비어 있을 때만 한 번의 갱신으로), DESIGN 5.1 qz_attempts·qz_responses
// - 응시는 항상 contest_id + player_id(로그인한 사용자)로 찾는다. 남의 응시는 읽지도 쓰지도 않는다.
// - 정답(correct_choice)은 채점에만 쓰고 돌려보내지 않는다.
import 'server-only'

import { createAdminClient } from './admin'

// ---- 단계 23: 화면 이탈 ----

// 내 응시의 현재 이탈 횟수(처음 화면을 그릴 때). 응시가 없으면 0.
export async function getMyLeaveCount(contestId: string, userId: string): Promise<number> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_attempts')
    .select('leave_count')
    .eq('contest_id', contestId)
    .eq('player_id', userId)
    .maybeSingle()
  if (error) throw new Error('이탈 횟수를 읽지 못했습니다.')
  return typeof data?.leave_count === 'number' ? data.leave_count : 0
}

// 이탈 1회를 더한다. 자기 응시이고 미제출일 때만. 바뀐 횟수를 돌려주고, 기록하지 않았으면 null.
// - 브라우저가 보낸 횟수는 받지 않는다. 늘 「지금 값 + 1」이다.
// - 동시에 두 번 와도 하나가 사라지지 않게, 읽은 값이 그대로일 때만 바꾸고 아니면 다시 읽는다(최대 3번).
export async function incrementMyLeaveCount(contestId: string, userId: string): Promise<number | null> {
  const admin = createAdminClient()
  for (let i = 0; i < 3; i++) {
    const { data, error } = await admin
      .from('qz_attempts')
      .select('id, leave_count, submitted_at')
      .eq('contest_id', contestId)
      .eq('player_id', userId)
      .maybeSingle()
    if (error) throw new Error('응시를 읽지 못했습니다.')
    if (!data || data.submitted_at !== null) return null

    const next = (data.leave_count as number) + 1
    const { data: updated, error: upErr } = await admin
      .from('qz_attempts')
      .update({ leave_count: next })
      .eq('id', data.id)
      .eq('leave_count', data.leave_count)
      .is('submitted_at', null)
      .select('leave_count')
    if (upErr) throw new Error('이탈 횟수를 기록하지 못했습니다.')
    if ((updated ?? []).length === 1) return next
  }
  return null
}

// ---- 단계 24: 제출과 채점 ----

// 채점용 정답. 이 대회의 문항 가운데 응시에 저장된 id만.
export async function getCorrectChoices(contestId: string, questionIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (questionIds.length === 0) return map
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .select('id, correct_choice')
    .eq('contest_id', contestId)
    .in('id', questionIds)
  if (error) throw new Error('채점에 필요한 문항을 읽지 못했습니다.')
  for (const row of (data ?? []) as { id: string; correct_choice: number }[]) map.set(row.id, row.correct_choice)
  return map
}

// 제출을 「한 번의 갱신」으로 접수한다(DESIGN 6.8-5). submitted_at이 비어 있을 때만 바뀐다.
// 접수했으면 true, 이미 제출된 응시면 false.
export async function claimSubmission(input: {
  attemptId: string
  submittedAt: Date
  isLate: boolean
  score: number
}): Promise<boolean> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_attempts')
    .update({
      submitted_at: input.submittedAt.toISOString(),
      is_late: input.isLate,
      score: input.score,
    })
    .eq('id', input.attemptId)
    .is('submitted_at', null)
    .select('id')
  if (error) throw new Error('제출을 기록하지 못했습니다.')
  return (data ?? []).length === 1
}

// 답안 저장(섞기 전 번호). 제출을 접수한 뒤 한 번만 부른다.
export async function insertResponses(
  attemptId: string,
  rows: { questionId: string; choice: number }[],
): Promise<void> {
  if (rows.length === 0) return
  const admin = createAdminClient()
  const { error } = await admin
    .from('qz_responses')
    .insert(rows.map((r) => ({ attempt_id: attemptId, question_id: r.questionId, choice: r.choice })))
  if (error) throw new Error('답안을 저장하지 못했습니다.')
}

// 제출 결과 안내용: 지각인지만. 점수·정답은 돌려보내지 않는다(내 답안은 단계 25).
export async function getMySubmissionState(
  contestId: string,
  userId: string,
): Promise<{ submitted: boolean; isLate: boolean } | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_attempts')
    .select('submitted_at, is_late')
    .eq('contest_id', contestId)
    .eq('player_id', userId)
    .maybeSingle()
  if (error) throw new Error('응시를 읽지 못했습니다.')
  if (!data) return null
  return { submitted: data.submitted_at !== null, isLate: data.is_late === true }
}
