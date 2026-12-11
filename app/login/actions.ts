'use server'
// 로그인·로그아웃 서버 액션 (PLAN 단계 12)
// 근거: R-AUTH-2, R-AUTH-3, DESIGN 6.1
// - 이메일·비밀번호 확인은 서버에서 Supabase Auth가 한다.
// - 비밀번호는 기록하거나 화면에 다시 보내지 않는다.
import { redirect } from 'next/navigation'
import { createSessionClient } from '../../lib/supabase/session'

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')

  if (!email || !password) {
    redirect('/login?error=empty')
  }

  const supabase = await createSessionClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    // 이메일이 틀렸는지 비밀번호가 틀렸는지는 알려 주지 않는다.
    redirect('/login?error=failed')
  }

  redirect('/')
}

export async function logout() {
  const supabase = await createSessionClient()
  await supabase.auth.signOut()
  redirect('/')
}
