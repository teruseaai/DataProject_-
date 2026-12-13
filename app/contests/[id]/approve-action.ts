'use server'
// 초안 승인 서버 액션 (PLAN 단계 19)
// 근거: DESIGN 6.5, DESIGN 7.2(1~5번), R-Q-5, R-Q-8, R-CON-5, R-BLK-2
// - 화면에서 단추를 숨기는 것과 따로, 이 액션이 서버 시각과 DB의 자료로 모든 검사를 한다.
// - 막히면 승인하지 않고 대회 화면으로 돌려보내 result에 「막힘」을 보인다(page.tsx).
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { checkOwner } from '../../../lib/supabase/setter-area'
import {
  getQuestionForApproval,
  getSourceForApproval,
  markApproved,
} from '../../../lib/supabase/approval-db'
import { checkApproval } from '../../../lib/approval'

function back(contestId: string, msg: string): never {
  redirect(`/contests/${encodeURIComponent(contestId)}?msg=${msg}`)
}

export async function approveQuestion(contestId: string, questionId: string) {
  // 7.2-1: 로그인, 그 대회의 출제자, 지금(서버 시각)이 시작 시각 전
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const owner = await checkOwner(contestId, user.id)
  if ('reason' in owner) {
    if (owner.reason === 'not-found') redirect('/')
    back(contestId, 'not-owner')
  }
  if (owner.started) back(contestId, 'started')

  // 이 대회의 문항인지(남의 대회 문항 id를 보내도 여기서 막힘)
  const question = await getQuestionForApproval(contestId, questionId)
  if (!question) back(contestId, 'a-not-found')
  if (question.approved) back(contestId, 'a-already')

  // 7.2-2~5: DB에 저장된 문항과 자료로 검사(브라우저가 보낸 값은 쓰지 않음)
  const source = await getSourceForApproval(contestId)
  const failure = checkApproval(question, source)
  if (failure) back(contestId, `a-${failure}`)

  // 저장. 그 사이 누가 먼저 승인했으면 바뀐 행이 없다.
  const changed = await markApproved(contestId, questionId)
  if (!changed) back(contestId, 'a-already')

  back(contestId, 'a-ok')
}
