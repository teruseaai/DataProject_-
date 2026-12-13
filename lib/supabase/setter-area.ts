// 출제자 영역 서버 함수: 수정 가능 여부 검사, 자료·문항 읽기와 저장 (서버 전용, PLAN 단계 17·18)
// 근거: DESIGN 6.3(자료와 문항: 그 대회의 출제자인지, 지금이 시작 시각 전인지 서버가 확인),
//       DESIGN 7.1(자료·문항 넣기는 자기 대회 출제자만, 시작 뒤에는 아무도), R-Q-1, R-Q-2, R-Q-4, R-Q-6, R-CON-5, R-SC-3
// - 자료와 정답·근거는 그 대회의 출제자에게만 보낸다. 부르는 쪽은 checkOwner로 먼저 확인한다.
// - 시각 비교는 서버 시계의 절대 시각(밀리초)으로 한다. 서버의 시간대 설정과 상관없다.
import 'server-only'

import { createAdminClient } from './admin'
import { getMyRole } from './profile'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type OwnerCheck =
  | { ok: true; started: boolean }
  | { ok: false; reason: 'not-found' | 'not-owner' }

// 이 사용자가 이 대회의 출제자인지, 대회가 시작했는지 확인한다.
// setter_id는 비교에만 쓰고 화면이나 응답으로 보내지 않는다.
export async function checkOwner(contestId: string, userId: string): Promise<OwnerCheck> {
  if (!UUID.test(contestId)) return { ok: false, reason: 'not-found' }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contests')
    .select('setter_id, starts_at')
    .eq('id', contestId)
    .maybeSingle()

  if (error) throw new Error('대회를 읽지 못했습니다.')
  if (!data) return { ok: false, reason: 'not-found' }

  // 자기 대회이면서 역할이 setter여야 한다.
  if (data.setter_id !== userId) return { ok: false, reason: 'not-owner' }
  if ((await getMyRole(userId)) !== 'setter') return { ok: false, reason: 'not-owner' }

  const started = Date.now() >= new Date(data.starts_at).getTime()
  return { ok: true, started }
}

// ---- 자료 (qz_contest_sources) ----

export async function getSourceText(contestId: string): Promise<string> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contest_sources')
    .select('source_text')
    .eq('contest_id', contestId)
    .maybeSingle()
  if (error) throw new Error('자료를 읽지 못했습니다.')
  return data?.source_text ?? ''
}

// 대회마다 1행(PK contest_id). 있으면 바꾸고 없으면 만든다.
export async function saveSourceText(contestId: string, sourceText: string): Promise<void> {
  const admin = createAdminClient()
  const { error } = await admin
    .from('qz_contest_sources')
    .upsert({ contest_id: contestId, source_text: sourceText }, { onConflict: 'contest_id' })
  if (error) throw new Error('자료를 저장하지 못했습니다.')
}

// ---- 문항 (qz_questions) ----

export type DraftQuestion = {
  id: string
  body: string
  choices: string[]
  correct_choice: number
  approved: boolean
  criterion: string | null
  evidence: string | null
  evidence_source: string | null
}

// 출제자용 목록(정답·근거 포함). 반드시 checkOwner를 통과한 뒤에만 부른다.
export async function listQuestionsForOwner(contestId: string): Promise<DraftQuestion[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_questions')
    .select('id, body, choices, correct_choice, approved, criterion, evidence, evidence_source')
    .eq('contest_id', contestId)
  if (error) throw new Error('문항을 읽지 못했습니다.')
  return (data ?? []) as DraftQuestion[]
}

// 초안으로만 저장한다(approved = false, R-Q-2).
export async function insertDraftQuestion(input: {
  contestId: string
  body: string
  choices: [string, string, string, string]
  correctChoice: number
  criterion: string | null
  evidence: string | null
  evidenceSource: string | null
}): Promise<void> {
  const admin = createAdminClient()
  const { error } = await admin.from('qz_questions').insert({
    id: crypto.randomUUID(),
    contest_id: input.contestId,
    body: input.body,
    choices: input.choices,
    correct_choice: input.correctChoice,
    approved: false,
    criterion: input.criterion,
    evidence: input.evidence,
    evidence_source: input.evidenceSource,
  })
  if (error) throw new Error('문항을 저장하지 못했습니다.')
}
