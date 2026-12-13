'use server'
// AI 초안 서버 액션 (PLAN 단계 20)
// 근거: DESIGN 6.4-1~4, R-AI-1(source-text의 자료로 초안), R-AI-2(실패하면 「실패」와 손으로 넣는 칸 안내), R-Q-2(초안으로 시작)
// - ai-draft는 source-text와 같은 양식에 있어, 누르면 자료 글이 함께 온다.
// - 자료 저장과 같은 확인(로그인 → 그 대회의 출제자 → 서버 시각으로 시작 전)을 먼저 하고(DESIGN 6.4-1 → 6.3-3), 자료를 저장한다.
// - AI가 만든 문항은 approved = false 초안으로만 저장한다. 승인은 단계 19의 승인 검사를 거쳐야 한다.
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { checkOwner, saveSourceText, insertDraftQuestion } from '../../../lib/supabase/setter-area'
import { requestAiDraft } from '../../../lib/openrouter'

function back(contestId: string, msg: string): never {
  redirect(`/contests/${encodeURIComponent(contestId)}?msg=${msg}`)
}

export async function aiDraft(contestId: string, formData: FormData) {
  // 1. 자료 저장과 같은 확인
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const owner = await checkOwner(contestId, user.id)
  if ('reason' in owner) {
    if (owner.reason === 'not-found') redirect('/')
    back(contestId, 'not-owner')
  }
  if (owner.started) back(contestId, 'started')

  // 2. source-text 칸의 글을 손대지 않고 저장(DESIGN 6.4-1). 승인 검사가 이 저장본과 비교한다.
  const sourceText = String(formData.get('source_text') ?? '')
  if (sourceText.trim() === '') back(contestId, 'source-empty')
  await saveSourceText(contestId, sourceText)

  // 3. 오픈라우터에 1차 → 2차 → 3차 순서로 요청
  const draft = await requestAiDraft(sourceText)
  if (!draft) back(contestId, 'ai-failed')

  // 4. 초안으로만 저장
  await insertDraftQuestion({
    contestId,
    body: draft.body,
    choices: draft.choices,
    correctChoice: draft.correctChoice,
    criterion: draft.criterion,
    evidence: draft.evidence,
    evidenceSource: draft.evidenceSource,
  })
  back(contestId, 'ai-ok')
}
