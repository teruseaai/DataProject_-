// /contests/[id]/attempt 화면: 응시 화면 (PLAN 단계 22, 23, 24)
// 근거: DESIGN 4절(그 응시의 응시자), DESIGN 4.2, DESIGN 6.7, DESIGN 6.8, R-AT-4, R-AT-7, R-AT-8, R-AT-10~13, R-LV-4, R-SC-3,
//       PRD 5절(attempt-question, answer-choice, submit-answers, result)
// - 응시는 「로그인한 사용자의 것」만 찾는다. 주소에 응시 id가 없어 남의 응시를 열 수 없다.
// - 저장된 순서(question_order, choice_orders)대로 문항 전체를 한 화면에 보인다. 새로 고쳐도 같은 순서다.
// - 브라우저로 보내는 것은 본문과 선택지 글뿐이다. 선택지의 값은 화면 자리 번호(1~4)라 섞기 전 번호·정답을 알 수 없다.
// - 제출한 뒤에는 결과(result: 「제출」·「지각」·「막힘」)만 보인다. 점수와 정답은 보내지 않는다(내 답안은 단계 25).
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { getContest } from '../../../../lib/supabase/contests'
import { getMyAttempt, getQuestionsForPlayer, TIME_LIMIT_MS } from '../../../../lib/supabase/attempts'
import { getMyLeaveCount, getMySubmissionState } from '../../../../lib/supabase/attempt-write'
import LeaveTracker from './leave-tracker'
import { submitAnswers } from './submit-action'

export default async function AttemptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ msg?: string }>
}) {
  await connection() // 요청마다 서버 시각과 DB로 새로 그린다.

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const attempt = await getMyAttempt(contest.id, user.id)
  if (!attempt) redirect(`/contests/${contest.id}`)

  const { msg } = await searchParams

  // ---- 제출한 뒤: 결과만 보인다 ----
  if (attempt.submitted_at !== null) {
    // 「이미 제출」은 제출 액션이 돌려보낸 경우에만. 「제출」·「지각」은 주소 값이 아니라 DB의 is_late로 정한다.
    let resultText = '막힘: 이미 제출한 응시입니다. 답안은 한 번만 낼 수 있습니다.'
    if (msg !== 'already') {
      const state = await getMySubmissionState(contest.id, user.id)
      resultText =
        state !== null && state.isLate
          ? '지각: 제한 시간 5분이 지난 뒤 제출되어 0점으로 기록했습니다.'
          : '제출: 답안을 접수했습니다.'
    }

    return (
      <main>
        <h1>{contest.title}</h1>
        <p data-testid="result" role="status">
          {resultText}
        </p>
        <p>
          <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
        </p>
      </main>
    )
  }

  // ---- 제출 전: 문항과 제출 단추 ----
  const rows = await getQuestionsForPlayer(contest.id, attempt.question_order)
  const byId = new Map(rows.map((r) => [r.id, r]))
  const ordered = attempt.question_order
    .map((qid) => {
      const q = byId.get(qid)
      if (!q) return null
      const order = attempt.choice_orders[qid] ?? [1, 2, 3, 4]
      // 화면 자리 i(1~4)에는 섞기 전 번호 order[i-1]의 선택지 글을 놓는다. 번호 자체는 보내지 않는다.
      const shown = order.map((orig) => q.choices[orig - 1] ?? '')
      return { id: q.id, body: q.body, shown }
    })
    .filter((q): q is { id: string; body: string; shown: string[] } => q !== null)

  // 남은 시간: 서버 시각으로 계산(started_at + 5분 − 지금). 화면을 새로 고치면 다시 계산한다.
  const deadline = new Date(attempt.started_at).getTime() + TIME_LIMIT_MS
  const leftSec = Math.max(0, Math.floor((deadline - Date.now()) / 1000))
  const timeText =
    leftSec > 0
      ? `남은 시간: ${Math.floor(leftSec / 60)}분 ${leftSec % 60}초 (화면을 연 시각 기준, 새로 고치면 다시 계산합니다)`
      : '제한 시간 5분이 지났습니다. 지금 제출하면 지각으로 기록되고 0점입니다.'

  const leaveCount = await getMyLeaveCount(contest.id, user.id)

  return (
    <main>
      <h1>{contest.title}</h1>

      {/* 단계 23: 화면 위쪽 이탈 안내(DESIGN 4.2) */}
      <LeaveTracker contestId={contest.id} initialCount={leaveCount} />

      <p>{timeText}</p>

      {/* 시간이 지나도 문항과 선택지, 제출 단추를 그대로 둔다(R-AT-8). */}
      <form action={submitAnswers.bind(null, contest.id)}>
        {ordered.map((q, qi) => (
          <fieldset key={q.id} data-testid="attempt-question">
            <legend>
              {qi + 1}. {q.body}
            </legend>
            {q.shown.map((text, ci) => (
              <p key={ci}>
                <label data-testid="answer-choice">
                  <input type="radio" name={`q_${q.id}`} value={ci + 1} /> {text}
                </label>
              </p>
            ))}
          </fieldset>
        ))}
        <button data-testid="submit-answers" type="submit">
          답안 제출
        </button>
      </form>

      <p>
        <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
