// 로그인 쿠키를 읽고 쓰는 서버 전용 Supabase 연결 (publishable 키 사용)
// 근거: DESIGN 6.1(Supabase Auth 이메일 로그인), DESIGN 3.5(서버 코드에서 처리)
// - 로그인(signInWithPassword)과 로그아웃(signOut)에 쓴다.
// - qz_ 테이블은 이 연결로 읽지 않는다(그것은 admin.ts의 일).
import 'server-only'

import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export async function createSessionClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url) throw new Error('환경 변수 NEXT_PUBLIC_SUPABASE_URL이 없습니다.')
  if (!publishableKey) throw new Error('환경 변수 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 없습니다.')

  const cookieStore = await cookies()

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        // 서버 액션에서는 쿠키를 쓸 수 있다. 서버 컴포넌트에서 불리면 오류가 나므로 무시한다.
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // 무시
        }
      },
    },
  })
}
