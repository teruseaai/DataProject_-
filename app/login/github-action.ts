'use server'
// 깃허브 로그인 서버 액션 (PLAN 단계 13-1)
// 근거: R-AUTH-1, DESIGN 6.1-1(Supabase Auth의 GitHub 공급자, 돌아올 주소는 배포 주소)
// - Supabase에 깃허브 인증 주소를 받아 그 주소로 보낸다.
// - 돌아올 주소는 지금 접속한 주소(origin) + /auth/callback 이다.
//   로컬에서는 http://localhost:3000, 배포 앱에서는 https://이름.vercel.app 이 된다.
// - publishable 키만 쓰는 서버 연결(session.ts)을 쓴다. secret 키는 쓰지 않는다.
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createSessionClient } from '../../lib/supabase/session'

async function currentOrigin(): Promise<string> {
  const h = await headers()

  // 폼 제출(POST)에는 브라우저가 Origin 머리글을 붙인다.
  const origin = h.get('origin')
  if (origin) return origin

  // 없을 때: Vercel 같은 프록시가 붙이는 x-forwarded-* 머리글, 그다음 host를 쓴다.
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function loginWithGithub() {
  const origin = await currentOrigin()
  const supabase = await createSessionClient()

  // @supabase/ssr는 PKCE 방식을 쓴다. 확인용 값(code verifier)은 쿠키에 저장된다.
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  })

  if (error || !data?.url) {
    redirect('/login?error=github')
  }

  // 깃허브 인증 화면(Supabase를 거침)으로 이동한다.
  redirect(data.url)
}
