// /contests/[id]/my-answers 화면: 내 답안과 점수 (PLAN 단계 25)
// 근거: DESIGN 4절(그 응시의 응시자), DESIGN 6.9, R-SC-4(제출 뒤 점수 바로), R-SC-5(공개 전 맞고 틀림 없음), R-SC-6(공개 뒤 정답),
//       R-SC-7(자기 답안만), PRD 5절(my-answers, my-score, my-answer-row, my-choice, correct-choice)
// - 응시는 로그인한 사용자의 것만 찾는다. 주소에 응시 id가 없어 남의 답안을 열 수 없다.
// - 정답 공개 시각(종료 + 5분, 서버 시각) 전에는 정답을 DB에서 읽지도 않는다. 그래서 브라우저로 갈 수 없다.
// - 공개 전 my-answer-row 안에는 「정답」「오답」「맞음」「틀림」 같은 글을 두지 않는다.
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { getContest } from '../../../../lib/supabase/contests'
import { getMyResult, getMyChoices, getQuestionsForResult, isRevealed } from '../../../../lib/supabase/results'

export default async function MyAnswersPage({ params }: { params: Promise<{ id: string }> }) {
  await connection() // 요청마다 서버 시각과 DB로 새로 그린다.

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const back = (
    <p>
      <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
    </p>
  )

  const result = await getMyResult(contest.id, user.id)
  if (!result || result.submitted_at === null) {
    return (
      <main>
        <h1>{contest.title}: 내 답안</h1>
        <p>{result ? '아직 답안을 제출하지 않았습니다.' : '이 대회에 응시한 기록이 없습니다.'}</p>
        {back}
      </main>
    )
  }

  const revealed = isRevealed(contest.ends_at, Date.now())
  const [mine, questions] = await Promise.all([
    getMyChoices(result.id),
    getQuestionsForResult(contest.id, result.question_order, revealed),
  ])

  return (
    <main>
      <h1>{contest.title}: 내 답안</h1>

      <section data-testid="my-answers">
        <p>
          내 점수: <span data-testid="my-score">{typeof result.score === 'number' ? result.score : 0}</span>
        </p>
        {result.is_late && <p>제한 시간이 지난 뒤 제출해 0점으로 기록되었습니다.</p>}
        {!revealed && <p>문항별 결과는 대회 종료 5분 뒤에 공개됩니다.</p>}

        {result.question_order.map((qid, i) => {
          const q = questions.get(qid)
          if (!q) return null
          const my = mine.get(qid)
          const myText = typeof my === 'number' ? q.choices[my - 1] ?? '' : '(고르지 않음)'
          return (
            <div key={qid} data-testid="my-answer-row">
              <p>
                {i + 1}. {q.body}
              </p>
              <p>
                내 답: <span data-testid="my-choice">{myText}</span>
              </p>
              {revealed && q.correct !== null && (
                <p>
                  정답: <span data-testid="correct-choice">{q.choices[q.correct - 1] ?? ''}</span>
                </p>
              )}
            </div>
          )
        })}
      </section>

      {back}
    </main>
  )
}
