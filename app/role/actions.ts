'use server'
// 역할 저장 서버 액션 (PLAN 단계 13-2)
// 근거: R-ROLE-4~6, DESIGN 6.1-3
// - 누가 저장하는지는 브라우저가 보낸 값이 아니라 서버가 로그인 쿠키로 확인한 사용자다.
// - 브라우저에서 받는 값은 role 하나뿐이고, setter·player 말고는 받지 않는다.
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../lib/supabase/auth'
import { createProfileOnce, type Role } from '../../lib/supabase/profile'

export async function chooseRole(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const role = String(formData.get('role') ?? '')
  if (role !== 'setter' && role !== 'player') {
    redirect('/role?error=invalid')
  }

  // 이미 역할이 있으면 바꾸지 않고 첫 화면으로 보낸다.
  await createProfileOnce(user.id, role as Role)
  redirect('/')
}
