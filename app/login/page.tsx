// /login 화면: 이메일·비밀번호 로그인(PLAN 단계 12), 깃허브 로그인(PLAN 단계 13-1)
// 근거: R-AUTH-1, R-AUTH-2, PRD 5절(login-email, login-password, login-submit, login-github), DESIGN 4절
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../lib/supabase/auth'
import { login } from './actions'
import { loginWithGithub } from './github-action'

const ERROR_TEXT: Record<string, string> = {
  empty: '이메일과 비밀번호를 모두 넣어 주세요.',
  failed: '로그인하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.',
  github: '깃허브로 로그인하지 못했습니다. 다시 시도하거나 이메일로 로그인해 주세요.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  // 이미 로그인한 사람은 첫 화면으로 보낸다(DESIGN 4절: 로그인하지 않은 사람의 화면).
  const user = await getCurrentUser()
  if (user) redirect('/')

  const { error } = await searchParams
  const errorText = error ? ERROR_TEXT[error] : undefined

  return (
    <main>
      <h1>로그인</h1>

      {errorText && <p role="alert">{errorText}</p>}

      <form action={loginWithGithub}>
        <button data-testid="login-github" type="submit">
          깃허브로 로그인
        </button>
      </form>

      <h2>이메일로 로그인</h2>

      <form action={login}>
        <p>
          <label>
            이메일
            <br />
            <input data-testid="login-email" type="email" name="email" autoComplete="email" required />
          </label>
        </p>
        <p>
          <label>
            비밀번호
            <br />
            <input
              data-testid="login-password"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
        </p>
        <button data-testid="login-submit" type="submit">
          로그인
        </button>
      </form>

      <p>
        <a href="/">첫 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
