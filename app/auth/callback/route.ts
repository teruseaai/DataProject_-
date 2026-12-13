// 깃허브 인증 뒤 돌아오는 경로: GET /auth/callback?code=... (PLAN 단계 13-1)
// 근거: R-AUTH-1(인증 뒤 이 앱의 배포 주소로 돌아옴), DESIGN 6.1-1
// - Supabase가 보낸 code를 로그인 세션(쿠키)으로 바꾼다.
// - 돌아간 뒤 갈 곳은 '/'로 고정한다. 주소에 실린 값으로 다른 곳에 보내지 않는다(다른 사이트로 보내는 허점 방지).
// - publishable 키만 쓰는 서버 연결(session.ts)을 쓴다. secret 키는 쓰지 않는다.
import { NextResponse, type NextRequest } from 'next/server'
import { createSessionClient } from '../../../lib/supabase/session'

function appOrigin(request: NextRequest): string {
  // 로컬 개발에서는 요청 주소의 origin을 쓴다.
  if (process.env.NODE_ENV === 'development') return request.nextUrl.origin

  // 배포(Vercel)에서는 프록시가 붙이는 x-forwarded-host가 있으면 그 주소를 쓴다(Supabase 예제와 같은 방식).
  const forwardedHost = request.headers.get('x-forwarded-host')
  if (forwardedHost) return `https://${forwardedHost}`

  return request.nextUrl.origin
}

export async function GET(request: NextRequest) {
  const origin = appOrigin(request)
  const code = request.nextUrl.searchParams.get('code')

  // 깃허브에서 거절했거나 code가 없으면 로그인 화면으로 돌려보낸다.
  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=github`)
  }

  const supabase = await createSessionClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=github`)
  }

  // TODO(단계 13-2): 여기서 로그인한 사용자의 qz_profiles 행이 있는지 서버에서 확인한다.
  //   - 행이 없으면 `${origin}/role` 로 보낸다(DESIGN 6.1-3: 첫 로그인 뒤 역할 선택).
  //   - 행이 있으면 아래처럼 첫 화면으로 보낸다.
  //   지금(13-1)은 이 분기를 만들지 않았다.

  return NextResponse.redirect(`${origin}/`)
}
