// /contests/[id]/attempts 화면: 출제자의 응시 목록 (PLAN 단계 27)
// 근거: DESIGN 4절(/contests/[id]/attempts, 그 대회의 출제자, 표지 leave-count), DESIGN 6.11, DESIGN 7.1(응시 목록과 leave-count 보기),
//       R-LV-3, PRD 5절 leave-count
// - 로그인하지 않았으면 /login으로 보낸다.
// - 서버가 checkOwner로 「그 대회를 만든 출제자(역할 setter)」인지 확인한다. 아니면 목록을 DB에서 읽지 않고 「막힘」 안내만 보인다.
// - 응시마다 표시 이름과 화면 이탈 횟수만 보인다. 답안·정답·점수·이메일은 넣지 않는다.
// - checkOwner의 결과는 두 경우로 나뉘므로 'reason' in 값으로 나눈다(strict: false에서도 동작, 지난 빌드 오류 ①을 피함).
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { getContest } from '../../../../lib/supabase/contests'
import { checkOwner } from '../../../../lib/supabase/setter-area'
import { listAttemptsForOwner } from '../../../../lib/supabase/attempt-list'

export default async function AttemptsPage({ params }: { params: Promise<{ id: string }> }) {
  await connection() // 요청마다 DB에서 새로 읽는다.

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

  const owner = await checkOwner(contest.id, user.id)
  if ('reason' in owner) {
    return (
      <main>
        <h1>{contest.title}: 응시 목록</h1>
        <p role="alert">막힘: 이 대회의 출제자만 응시 목록을 볼 수 있습니다.</p>
        {back}
      </main>
    )
  }

  const rows = await listAttemptsForOwner(contest.id)

  return (
    <main>
      <h1>{contest.title}: 응시 목록</h1>
      <p>응시마다 응시 화면을 벗어난 횟수입니다. 이 횟수는 점수에 영향을 주지 않습니다.</p>

      {rows.length === 0 ? (
        <p>아직 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>이름</th>
              <th>화면 이탈 횟수</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{r.name}</td>
                <td data-testid="leave-count">{r.leaveCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {back}
    </main>
  )
}
