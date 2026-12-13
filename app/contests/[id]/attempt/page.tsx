// /contests/[id]/attempt 화면: 응시 화면 (PLAN 단계 22)
// 근거: DESIGN 4절(그 응시의 응시자), DESIGN 4.2, DESIGN 6.7-1, R-AT-4, R-AT-8, R-AT-10~12, R-SC-3, PRD 5절(attempt-question, answer-choice)
// - 응시는 「로그인한 사용자의 것」만 찾는다. 주소에 응시 id가 없어 남의 응시를 열 수 없다.
// - 저장된 순서(question_order, choice_orders)대로 문항 전체를 한 화면에 보인다. 새로 고쳐도 같은 순서다.
// - 브라우저로 보내는 것은 본문과 선택지 글뿐이다. 선택지의 값은 화면 자리 번호(1~4)라 섞기 전 번호·정답을 알 수 없다.
// - 제출 단추(submit-answers)와 화면 이탈 안내는 단계 23·24에서 더한다.
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { getContest } from '../../../../lib/supabase/contests'
import { getMyAttempt, getQuestionsForPlayer, TIME_LIMIT_MS } from '../../../../lib/supabase/attempts'

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  await connection() // 요청마다 서버 시각과 DB로 새로 그린다.

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const attempt = await getMyAttempt(contest.id, user.id)
  if (!attempt) redirect(`/contests/${contest.id}`)

  if (attempt.submitted_at !== null) {
    return (
      <main>
        <h1>{contest.title}</h1>
        <p>이 응시는 이미 제출했습니다.</p>
        <p>
          <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
        </p>
      </main>
    )
  }

  // 저장된 순서대로 문항을 놓는다.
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
      : '제한 시간 5분이 지났습니다. 지금 제출하면 지각으로 기록됩니다.'

  return (
    <main>
      <h1>{contest.title}</h1>
      <p>{timeText}</p>

      {/* 단계 24에서 이 양식에 제출 단추와 서버 액션을 더한다. 시간이 지나도 문항과 선택지는 그대로 둔다(R-AT-8). */}
      <form>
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
      </form>

      <p>
        <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
