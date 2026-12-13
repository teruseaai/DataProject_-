'use server'
// 화면 이탈 1회 기록 서버 액션 (PLAN 단계 23)
// 근거: DESIGN 6.7-2, R-LV-1, R-LV-2(기록만, 점수와 무관), DESIGN 7.3(leave_count를 줄이거나 남의 것을 고침)
// - 받는 값은 대회 id뿐이다. 횟수는 받지 않는다. 누구의 응시인지는 로그인 쿠키로 서버가 정한다.
// - 바뀐 횟수를 돌려준다. 기록하지 않았으면(로그인 안 함, 응시 없음, 이미 제출) null.
import { getCurrentUser } from '../../../../lib/supabase/auth'
import { incrementMyLeaveCount } from '../../../../lib/supabase/attempt-write'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function recordLeave(contestId: string): Promise<number | null> {
  if (typeof contestId !== 'string' || !UUID.test(contestId)) return null
  const user = await getCurrentUser()
  if (!user) return null
  return incrementMyLeaveCount(contestId, user.id)
}
