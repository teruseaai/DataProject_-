// 깃허브 인증 뒤 돌아오는 경로: GET /auth/callback?code=... (PLAN 단계 13-1, 13-2)
// 근거: R-AUTH-1(인증 뒤 이 앱의 배포 주소로 돌아옴), DESIGN 6.1-1, DESIGN 6.1-3
// - Supabase가 보낸 code를 로그인 세션(쿠키)으로 바꾼다.
// - qz_profiles에 행이 없으면 /role, 있으면 /로 보낸다. 주소에 실린 값으로 다른 곳에 보내지 않는다.
// - 세션은 publishable 키 연결(session.ts)로 만들고, qz_profiles 확인은 서버 전용 profile.ts가 한다.
import { NextResponse, type NextRequest } from 'next/server'
import { createSessionClient } from '../../../lib/supabase/session'
import { getMyRole } from '../../../lib/supabase/profile'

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
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)

  if (error || !data?.user) {
    return NextResponse.redirect(`${origin}/login?error=github`)
  }

  // 단계 13-2: qz_profiles에 이 사람의 행이 없으면 역할 선택 화면으로 보낸다(DESIGN 6.1-3).
  const role = await getMyRole(data.user.id)
  if (role === null) {
    return NextResponse.redirect(`${origin}/role`)
  }

  return NextResponse.redirect(`${origin}/`)
}
