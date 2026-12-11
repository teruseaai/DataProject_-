// 첫 화면의 로그인 상태 영역 (PLAN 단계 12)
// 근거: R-AUTH-3, DESIGN 4절(첫 화면: 로그인 상태, logout)
// - 로그인했으면 로그아웃 단추(logout)를, 아니면 /login으로 가는 링크를 보인다.
// - 서버 컴포넌트다. 로그인 여부는 서버가 getCurrentUser()로 확인한다.
import { getCurrentUser } from '../lib/supabase/auth'
import { logout } from './login/actions'

export default async function AuthStatus() {
  const user = await getCurrentUser()

  if (!user) {
    return (
      <p>
        <a href="/login">로그인</a>
      </p>
    )
  }

  return (
    <form action={logout}>
      <span>로그인 상태입니다. </span>
      <button data-testid="logout" type="submit">
        로그아웃
      </button>
    </form>
  )
}
