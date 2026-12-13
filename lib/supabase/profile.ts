// qz_profiles 읽기·만들기 (서버 전용, PLAN 단계 13-2)
// 근거: DESIGN 6.1-3(역할은 첫 로그인 뒤 /role에서 한 번만 정함), R-ROLE-4~6, DESIGN 3.5(qz_ 테이블은 서버 코드만)
// - secret 키 연결(admin.ts)을 쓰므로 'server-only'로 브라우저 코드에서 못 가져가게 한다.
import 'server-only'

import { createAdminClient } from './admin'

export type Role = 'setter' | 'player'

// 내 qz_profiles 행의 역할만 읽는다. 행이 없으면 null.
export async function getMyRole(userId: string): Promise<Role | null> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_profiles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw new Error('qz_profiles를 읽지 못했습니다.')
  return (data?.role as Role | undefined) ?? null
}

// display_name을 정한다(DESIGN 6.1-3에 더한 결정).
// - 깃허브 사용자 이름(user_metadata.user_name)을 쓴다.
// - 비어 있거나 가져올 수 없으면 「사용자-」 + user id 앞 4글자. 이메일은 쓰지 않는다.
export async function decideDisplayName(userId: string): Promise<string> {
  const fallback = `사용자-${userId.slice(0, 4)}`
  try {
    const admin = createAdminClient()
    const { data, error } = await admin.auth.admin.getUserById(userId)
    if (error || !data?.user) return fallback
    const name = data.user.user_metadata?.user_name
    return typeof name === 'string' && name.trim() !== '' ? name.trim() : fallback
  } catch {
    return fallback
  }
}

// 역할 행을 처음 한 번만 만든다. 이미 행이 있으면 아무것도 바꾸지 않는다(R-ROLE-4).
// 돌려주는 값: 'created'(새로 만듦) | 'exists'(이미 있었음)
export async function createProfileOnce(userId: string, role: Role): Promise<'created' | 'exists'> {
  if (role !== 'setter' && role !== 'player') throw new Error('잘못된 역할입니다.')

  if ((await getMyRole(userId)) !== null) return 'exists'

  const displayName = await decideDisplayName(userId)
  const admin = createAdminClient()

  // upsert가 아니라 insert만 한다. 동시에 두 번 눌러도 PK(user_id) 때문에 두 번째는 실패하고, 기존 행은 바뀌지 않는다.
  const { error } = await admin
    .from('qz_profiles')
    .insert({ user_id: userId, display_name: displayName, role })

  if (error) {
    if (error.code === '23505') return 'exists' // 같은 user_id가 이미 있음
    throw new Error('역할을 저장하지 못했습니다.')
  }
  return 'created'
}
