// 승인에 필요한 DB 읽기·쓰기 (서버 전용, PLAN 단계 19)
// 근거: DESIGN 6.5, DESIGN 7.2, DESIGN 3.5(qz_ 테이블은 서버 코드만)
import 'server-only'

import { createAdminClient } from './admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type QuestionForApproval = {
  id: string
  contest_id: string
  body: string
  choices: string[]
  approved: boolean
  criterion: string | null
  evidence: string | null
  evidence_source: string | null
}

// 승인할 문항 1개. 이 대회의 문항이 아니면 null(남의 대회 문항을 승인하지 못하게 함, DESIGN 7.3).
export async function getQuestionForApproval(
  contestId: string,
  questionId: string,
): Promise<QuestionForApproval | null> {
  if (!UUID.test(questionId)) return null
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .select('id, contest_id, body, choices, approved, criterion, evidence, evidence_source')
    .eq('id', questionId)
    .eq('contest_id', contestId)
    .maybeSingle()
  if (error) throw new Error('문항을 읽지 못했습니다.')
  return (data as QuestionForApproval | null) ?? null
}

// 그 대회의 자료. 없으면 null.
export async function getSourceForApproval(contestId: string): Promise<string | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contest_sources')
    .select('source_text')
    .eq('contest_id', contestId)
    .maybeSingle()
  if (error) throw new Error('자료를 읽지 못했습니다.')
  return data?.source_text ?? null
}

// approved를 true로 바꾼다. 이 대회의 문항이고 아직 초안일 때만 바뀐다.
// 바뀐 행이 없으면 false(이미 승인됨 등).
export async function markApproved(contestId: string, questionId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .update({ approved: true })
    .eq('id', questionId)
    .eq('contest_id', contestId)
    .eq('approved', false)
    .select('id')
  if (error) throw new Error('승인을 저장하지 못했습니다.')
  return (data ?? []).length === 1
}
