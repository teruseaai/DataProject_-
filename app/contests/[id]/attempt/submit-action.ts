'use server'
// 답안 제출·채점 서버 액션 (PLAN 단계 24)
// 근거: DESIGN 6.8-1~5, R-AT-5(제출한 답안은 고칠 수 없음), R-AT-6(5분, 서버 시각), R-AT-7(지각은 접수하되 0점, 「지각」),
//       R-AT-9(종료 뒤라도 제한 시간 안이면 제출 가능), R-AT-13(「제출」), R-SC-1(맞힌 문항 수), DESIGN 7.3
// - 응시는 로그인한 사용자의 것만 찾는다. 남의 응시에는 쓸 수 없다.
// - 답은 이 응시에 저장된 문항(question_order)에 대해서만 읽는다. 다른 대회·다른 응시의 문항 id로 보낸 값은 버린다.
// - 화면 자리 번호(1~4)를 choice_orders로 섞기 전 번호로 바꿔 저장한다.
// - 결과는 응시 화면으로 돌아가 DB 상태로 보인다(제출 → 「제출」, 지각 → 「지각」, 이미 제출 → 「막힘」).
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { getMyAttempt, TIME_LIMIT_MS } from '../../../../lib/supabase/attempts'
import { getCorrectChoices, claimSubmission, insertResponses } from '../../../../lib/supabase/attempt-write'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function submitAnswers(contestId: string, formData: FormData) {
  if (!UUID.test(contestId)) redirect('/')
  const page = `/contests/${encodeURIComponent(contestId)}/attempt`

  // 1. 로그인, 내 응시
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const attempt = await getMyAttempt(contestId, user.id)
  if (!attempt) redirect(`/contests/${encodeURIComponent(contestId)}`)

  // 2. 이미 제출했으면 막힘(R-AT-5)
  if (attempt.submitted_at !== null) redirect(`${page}?msg=already`)

  // 3. 제출 시각 = 서버 시각, 지각 판정(DESIGN 6.8-2·3)
  const submittedAt = new Date()
  const isLate = submittedAt.getTime() > new Date(attempt.started_at).getTime() + TIME_LIMIT_MS

  // 4. 답 읽기: 이 응시의 문항만, 화면 자리 1~4 → 섞기 전 번호
  const rows: { questionId: string; choice: number }[] = []
  for (const qid of attempt.question_order) {
    const pos = Number(formData.get(`q_${qid}`))
    const order = attempt.choice_orders[qid]
    if (!Number.isInteger(pos) || pos < 1 || pos > 4) continue // 고르지 않은 문항은 행을 두지 않음(오답)
    if (!Array.isArray(order) || order.length !== 4) continue
    const original = Number(order[pos - 1])
    if (Number.isInteger(original) && original >= 1 && original <= 4) rows.push({ questionId: qid, choice: original })
  }

  // 5. 채점(서버). 지각이면 0점(R-AT-7).
  let score = 0
  if (!isLate) {
    const correct = await getCorrectChoices(contestId, attempt.question_order)
    for (const r of rows) if (correct.get(r.questionId) === r.choice) score++
  }

  // 6. 한 번의 갱신으로 접수(submitted_at이 비어 있을 때만). 동시에 두 번 눌러도 하나만 접수된다.
  const claimed = await claimSubmission({ attemptId: attempt.id, submittedAt, isLate, score })
  if (!claimed) redirect(`${page}?msg=already`)

  // 7. 접수한 뒤 답안을 한 번만 저장(PK(attempt_id, question_id)가 한 문항 한 답을 지킨다)
  await insertResponses(attempt.id, rows)

  redirect(page)
}
