'use server'
// 응시 시작 서버 액션 (PLAN 단계 21)
// 근거: DESIGN 6.6, R-AT-1(진행 중에만), R-AT-2(승인 문항 5~20개), R-AT-3(한 번만), R-AT-4(이어 풀기), R-ROLE-7(출제자는 자기 대회 불가), R-BLK-2
// - 시각은 서버 시계로 잰다(DESIGN 2절). started_at도 서버 시각이다.
// - 막히면 응시를 만들지 않고 대회 화면으로 돌려보내 result에 「막힘」을 보인다(page.tsx).
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { getMyRole } from '../../../lib/supabase/profile'
import {
  getMyAttempt,
  getContestForAttempt,
  listApprovedQuestionIds,
  insertAttempt,
} from '../../../lib/supabase/attempts'
import { makeAttemptOrder } from '../../../lib/shuffle'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function back(contestId: string, msg: string): never {
  redirect(`/contests/${encodeURIComponent(contestId)}?msg=${msg}`)
}

function goAttempt(contestId: string): never {
  redirect(`/contests/${encodeURIComponent(contestId)}/attempt`)
}

export async function startAttempt(contestId: string) {
  if (!UUID.test(contestId)) redirect('/')

  // 1. 로그인, 역할 player
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if ((await getMyRole(user.id)) !== 'player') back(contestId, 'at-not-player')

  // 2. 대회가 있고, 요청자가 그 대회의 출제자가 아님(R-ROLE-7)
  const contest = await getContestForAttempt(contestId)
  if (!contest) redirect('/')
  if (contest.setter_id === user.id) back(contestId, 'at-own')

  // 3. 이미 응시가 있으면 새로 만들지 않는다(R-AT-3). 미제출이면 같은 응시로 이어 푼다(R-AT-4).
  const existing = await getMyAttempt(contestId, user.id)
  if (existing) {
    if (existing.submitted_at === null) goAttempt(contestId)
    back(contestId, 'at-done')
  }

  // 4. 서버 시각으로 starts_at ≤ 지금 < ends_at (R-AT-1)
  const now = Date.now()
  if (now < new Date(contest.starts_at).getTime()) back(contestId, 'at-before')
  if (now >= new Date(contest.ends_at).getTime()) back(contestId, 'at-ended')

  // 5. 승인된 문항 수 5~20 (R-AT-2). 승인한 문항만 쓴다(R-Q-2).
  const ids = await listApprovedQuestionIds(contestId)
  if (ids.length < 5 || ids.length > 20) back(contestId, 'at-count')

  // 6. 문항 순서와 선택지 순서를 섞어 저장(R-AT-10). started_at = 서버 시각.
  const { questionOrder, choiceOrders } = makeAttemptOrder(ids)
  await insertAttempt({
    contestId,
    playerId: user.id,
    startedAt: new Date(now),
    questionOrder,
    choiceOrders,
  })
  // 'exists'(동시에 두 번 누름)여도 UNIQUE가 두 번째를 막았으므로 같은 응시로 보낸다.
  goAttempt(contestId)
}
