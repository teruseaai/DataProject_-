// /role 화면: 첫 로그인 뒤 역할 선택 (PLAN 단계 13-2)
// 근거: DESIGN 4절(/role, 표지 없음), DESIGN 6.1-3, R-ROLE-5
// - 로그인하지 않았으면 /login으로, 이미 역할이 있으면 /로 보낸다(이 화면을 건너뜀).
// - DESIGN 4절에 이 화면의 data-testid가 없으므로 표지를 붙이지 않는다.
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../lib/supabase/auth'
import { getMyRole } from '../../lib/supabase/profile'
import { chooseRole } from './actions'

export default async function RolePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  if ((await getMyRole(user.id)) !== null) redirect('/')

  const { error } = await searchParams

  return (
    <main>
      <h1>역할 선택</h1>
      <p>처음 한 번만 고릅니다. 고른 뒤에는 바꿀 수 없습니다.</p>

      {error === 'invalid' && <p role="alert">출제자나 응시자 가운데 하나를 골라 주세요.</p>}

      <form action={chooseRole}>
        <p>
          <button type="submit" name="role" value="setter">
            출제자로 시작하기
          </button>
        </p>
        <p>
          <button type="submit" name="role" value="player">
            응시자로 시작하기
          </button>
        </p>
      </form>
    </main>
  )
}
