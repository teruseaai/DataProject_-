// /contests/[id] 화면: 대회 화면 뼈대 (PLAN 단계 15)
// 근거: DESIGN 4절(/contests/[id], 모두 볼 수 있음), R-CON-2(시작·종료 시각을 보임), R-ROLE-3
// - 이름과 시작·종료 시각만 보인다. 역할별 영역과 링크(leaderboard-link 등)는 뒤 단계에서 더한다.
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { getContest } from '../../../lib/supabase/contests'
import { formatKst } from '../../../lib/time'

export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  await connection() // 요청마다 DB에서 새로 읽는다(미리 만들어 둔 화면을 쓰지 않음).

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  return (
    <main>
      <h1>{contest.title}</h1>
      <p>시작 시각: {formatKst(contest.starts_at)} (한국 시각)</p>
      <p>종료 시각: {formatKst(contest.ends_at)} (한국 시각)</p>

      <p>
        <a href="/">첫 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
