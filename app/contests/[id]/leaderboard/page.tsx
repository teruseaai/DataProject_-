// /contests/[id]/leaderboard 화면: 순위표 (PLAN 단계 26)
// 근거: DESIGN 4절(모두, 외부인 포함), DESIGN 6.10, R-LB-1~6, PRD 5절(leaderboard-row, rank, name, score, elapsed)
// - 로그인하지 않아도 볼 수 있다.
// - 서버가 고른 순위, 이름(display_name), 점수, 걸린 시간(초)만 그린다. 이메일과 user_id는 없다.
// - rank, score, elapsed 칸에는 숫자만 쓴다(R-LB-6).
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { getContest } from '../../../../lib/supabase/contests'
import { getLeaderboard } from '../../../../lib/supabase/results'

export default async function LeaderboardPage({ params }: { params: Promise<{ id: string }> }) {
  await connection() // 요청마다 DB에서 새로 읽는다.

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  const rows = await getLeaderboard(contest.id)

  return (
    <main>
      <h1>{contest.title}: 순위표</h1>
      <p>제한 시간 안에 제출한 응시만 보입니다. 점수가 같으면 걸린 시간이 짧은 쪽이 앞섭니다.</p>

      {rows.length === 0 ? (
        <p>아직 순위표에 오른 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>순위</th>
              <th>이름</th>
              <th>점수</th>
              <th>걸린 시간(초)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} data-testid="leaderboard-row">
                <td data-testid="rank">{r.rank}</td>
                <td data-testid="name">{r.name}</td>
                <td data-testid="score">{r.score}</td>
                <td data-testid="elapsed">{r.elapsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p>
        <a href={`/contests/${contest.id}`}>대회 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
