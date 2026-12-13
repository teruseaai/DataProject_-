// 응시 읽기·만들기 (서버 전용, PLAN 단계 21·22)
// 근거: DESIGN 6.6(응시 시작), DESIGN 6.7-1(본문과 선택지만 보냄), DESIGN 5.1 qz_attempts, R-AT-1~4, R-AT-10~12, R-SC-3
// - 응시자에게 보낼 문항은 id, body, choices만 고른다. correct_choice, criterion, evidence, evidence_source는 읽지 않는다.
import 'server-only'

import { createAdminClient } from './admin'

export const TIME_LIMIT_MS = 5 * 60 * 1000 // 응시 제한 시간 5분(DESIGN 2절)

export type MyAttempt = {
  id: string
  started_at: string
  submitted_at: string | null
  question_order: string[]
  choice_orders: Record<string, number[]>
}

// 내 응시(대회당 1개). 없으면 null. 항상 player_id = 로그인한 사용자로 찾으므로 남의 응시는 읽지 않는다.
export async function getMyAttempt(contestId: string, userId: string): Promise<MyAttempt | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_attempts')
    .select('id, started_at, submitted_at, question_order, choice_orders')
    .eq('contest_id', contestId)
    .eq('player_id', userId)
    .maybeSingle()
  if (error) throw new Error('응시를 읽지 못했습니다.')
  return (data as MyAttempt | null) ?? null
}

// 응시 시작 검사에 쓰는 대회 정보. setter_id는 비교에만 쓰고 화면으로 보내지 않는다.
export async function getContestForAttempt(
  contestId: string,
): Promise<{ setter_id: string; starts_at: string; ends_at: string } | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contests')
    .select('setter_id, starts_at, ends_at')
    .eq('id', contestId)
    .maybeSingle()
  if (error) throw new Error('대회를 읽지 못했습니다.')
  return (data as { setter_id: string; starts_at: string; ends_at: string } | null) ?? null
}

// 승인된 문항 id만(R-Q-2: 승인한 문항만 대회에 씀)
export async function listApprovedQuestionIds(contestId: string): Promise<string[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .select('id')
    .eq('contest_id', contestId)
    .eq('approved', true)
  if (error) throw new Error('문항을 읽지 못했습니다.')
  return (data ?? []).map((r: { id: string }) => r.id)
}

// 응시 행을 만든다. 같은 대회에 이미 응시가 있으면(UNIQUE) 'exists'.
export async function insertAttempt(input: {
  contestId: string
  playerId: string
  startedAt: Date
  questionOrder: string[]
  choiceOrders: Record<string, number[]>
}): Promise<'created' | 'exists'> {
  const admin = createAdminClient()
  const { error } = await admin.from('qz_attempts').insert({
    id: crypto.randomUUID(),
    contest_id: input.contestId,
    player_id: input.playerId,
    started_at: input.startedAt.toISOString(),
    question_order: input.questionOrder,
    choice_orders: input.choiceOrders,
  })
  if (error) {
    if (error.code === '23505') return 'exists'
    throw new Error('응시를 시작하지 못했습니다.')
  }
  return 'created'
}

// 응시 화면용 문항: 본문과 선택지만. 그 대회의 승인된 문항 가운데 이 응시에 저장된 id만.
export async function getQuestionsForPlayer(
  contestId: string,
  questionIds: string[],
): Promise<{ id: string; body: string; choices: string[] }[]> {
  if (questionIds.length === 0) return []
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .select('id, body, choices')
    .eq('contest_id', contestId)
    .eq('approved', true)
    .in('id', questionIds)
  if (error) throw new Error('문항을 읽지 못했습니다.')
  return (data ?? []) as { id: string; body: string; choices: string[] }[]
}
