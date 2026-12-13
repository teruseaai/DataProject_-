// / 첫 화면: 대회 목록, 로그인 상태, 대회 개최 링크 (PLAN 단계 12, 15, 16)
// 근거: DESIGN 4절(/: contest-link, contest-new, logout), PRD 4절(목록은 개수 제한 없이 모두), R-ROLE-3
// - 외부인도 볼 수 있다. 목록에는 대회 이름과 시각만 보인다.
// - contest-new 링크는 출제자에게만 보인다. 실제 막는 일은 /contests/new와 그 서버 액션이 한다.
import { connection } from 'next/server'
import AuthStatus from './auth-status'
import { getCurrentUser } from '../lib/supabase/auth'
import { getMyRole } from '../lib/supabase/profile'
import { listContests } from '../lib/supabase/contests'
import { formatKst } from '../lib/time'

export default async function Home() {
  await connection() // 요청마다 DB에서 새로 읽는다.

  const user = await getCurrentUser()
  const role = user ? await getMyRole(user.id) : null
  const contests = await listContests()

  return (
    <main>
      <h1>퀴즈 대회</h1>

      <AuthStatus />

      {role === 'setter' && (
        <p>
          <a data-testid="contest-new" href="/contests/new">
            대회 개최
          </a>
        </p>
      )}

      <h2>대회 목록</h2>
      {contests.length === 0 ? (
        <p>아직 대회가 없습니다.</p>
      ) : (
        <ul>
          {contests.map((c) => (
            <li key={c.id}>
              <a data-testid="contest-link" href={`/contests/${c.id}`}>
                {c.title}
              </a>{' '}
              ({formatKst(c.starts_at)} ~ {formatKst(c.ends_at)})
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
