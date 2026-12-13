'use server'
// 출제자 영역 서버 액션: 자료 저장(단계 17), 문항 초안 저장(단계 18)
// 근거: DESIGN 6.3, DESIGN 7.1, R-Q-1~4, R-Q-6, R-CON-5, R-BLK-2
// - 대회 id는 브라우저가 보낸 값이지만, 서버가 매번 「로그인 → 그 대회의 출제자인가 → 시작 전인가」를 다시 확인한다.
// - 막힌 요청은 저장하지 않고 대회 화면으로 돌려보낸다.
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { checkOwner, saveSourceText, insertDraftQuestion } from '../../../lib/supabase/setter-area'

function back(contestId: string, msg: string): never {
  redirect(`/contests/${encodeURIComponent(contestId)}?msg=${msg}`)
}

// 공통: 로그인, 자기 대회, 시작 전
async function requireEditable(contestId: string): Promise<void> {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const check = await checkOwner(contestId, user.id)
  if ('reason' in check) {
    if (check.reason === 'not-found') redirect('/')
    back(contestId, 'not-owner')
  }
  if (check.started) back(contestId, 'started')
}

// 단계 17: 자료 저장(source-save)
export async function saveSource(contestId: string, formData: FormData) {
  await requireEditable(contestId)

  // 근거 문장을 「그대로」 비교하므로(DESIGN 7.2) 자료 글은 손대지 않고 저장한다.
  const sourceText = String(formData.get('source_text') ?? '')
  if (sourceText.trim() === '') back(contestId, 'source-empty')

  await saveSourceText(contestId, sourceText)
  back(contestId, 'source-saved')
}

// 단계 18: 문항 초안 저장(question-save)
export async function saveQuestion(contestId: string, formData: FormData) {
  await requireEditable(contestId)

  const text = (name: string) => String(formData.get(name) ?? '').trim()
  const optional = (name: string) => {
    const v = text(name)
    return v === '' ? null : v
  }

  const body = text('body')
  const choices = [text('choice_1'), text('choice_2'), text('choice_3'), text('choice_4')] as [
    string,
    string,
    string,
    string,
  ]
  const correct = Number(text('correct'))

  if (body === '') back(contestId, 'q-body')
  if (choices.some((c) => c === '')) back(contestId, 'q-choices')
  if (!Number.isInteger(correct) || correct < 1 || correct > 4) back(contestId, 'q-correct')

  // 판단 기준·근거 문장·출처는 초안에서는 비어 있어도 된다. 승인할 때 검사한다(DESIGN 5.1, 7.2 → 단계 19).
  await insertDraftQuestion({
    contestId,
    body,
    choices,
    correctChoice: correct,
    criterion: optional('criterion'),
    evidence: optional('evidence'),
    evidenceSource: optional('evidence_source'),
  })
  back(contestId, 'q-saved')
}
