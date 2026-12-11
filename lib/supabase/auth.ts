// 로그인한 사용자를 확인하는 서버 공통 함수
// 근거: DESIGN 3.5(서버 코드가 로그인한 사용자를 확인), DESIGN 6.1(Supabase Auth)
// - 브라우저가 보낸 로그인 쿠키를 publishable 키로 Supabase Auth에 확인한다.
// - getClaims()는 토큰의 서명을 검사한다. getSession()은 검사하지 않으므로 쓰지 않는다.
// - 로그인하지 않았거나 토큰이 올바르지 않으면 null을 돌려준다.
import 'server-only'

import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export type CurrentUser = {
  id: string // auth.users.id = qz_profiles.user_id
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url) throw new Error('환경 변수 NEXT_PUBLIC_SUPABASE_URL이 없습니다.')
  if (!publishableKey) throw new Error('환경 변수 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 없습니다.')

  const cookieStore = await cookies()

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        // 서버 컴포넌트에서는 쿠키를 쓸 수 없어 오류가 난다. 그때는 무시한다.
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // 무시
        }
      },
    },
  })

  // createServerClient와 getClaims() 사이에는 다른 코드를 넣지 않는다(Supabase 문서의 주의 사항).
  const { data, error } = await supabase.auth.getClaims()

  if (error || !data?.claims?.sub) return null

  return { id: data.claims.sub }
}
