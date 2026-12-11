// 서버 전용 Supabase 연결 (secret 키 사용)
// 근거: DESIGN 3.5(강의 7장 방식), DESIGN 9절(환경 변수), R-TECH-3
// - secret 키는 RLS를 거치지 않으므로, 이 파일은 서버 코드에서만 가져다 쓴다.
// - 'server-only' 때문에 브라우저 코드('use client' 파일)에서 이 파일을 가져오면 빌드가 실패한다.
import 'server-only'

import { createClient } from '@supabase/supabase-js'

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secretKey = process.env.SUPABASE_SECRET_KEY

  // 값이 없으면 변수 이름만 알리고 멈춘다(값은 출력하지 않음).
  if (!url) throw new Error('환경 변수 NEXT_PUBLIC_SUPABASE_URL이 없습니다.')
  if (!secretKey) throw new Error('환경 변수 SUPABASE_SECRET_KEY가 없습니다.')

  // 요청마다 새로 만든다. 로그인 세션은 저장하지 않는다(서버용 연결이므로).
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
