'use server'
// 대회 개최 서버 액션 (PLAN 단계 16)
// 근거: DESIGN 6.2, R-CON-1(출제자만), R-CON-3(시작은 지금 이후), R-CON-4(6분~24시간), R-CON-6(한국 시각)
// - 화면에서 단추를 숨기는 것과 따로, 이 서버 액션이 모든 검사를 한다(R-BLK-2).
// - 지금 시각은 서버 시계로 잰다. 브라우저가 보낸 시각은 쓰지 않는다(DESIGN 2절).
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { getMyRole } from '../../../lib/supabase/profile'
import { insertContest } from '../../../lib/supabase/contests'
import { parseKstInput } from '../../../lib/time'

const MIN_MS = 6 * 60 * 1000 // 6분
const MAX_MS = 24 * 60 * 60 * 1000 // 24시간

export async function createContest(formData: FormData) {
  // 1. 로그인과 역할(출제자만)
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if ((await getMyRole(user.id)) !== 'setter') redirect('/contests/new?error=blocked')

  // 2. 값 읽기
  const title = String(formData.get('title') ?? '').trim()
  const startsAt = parseKstInput(String(formData.get('starts') ?? ''))
  const endsAt = parseKstInput(String(formData.get('ends') ?? ''))

  if (!title) redirect('/contests/new?error=title')
  if (!startsAt || !endsAt) redirect('/contests/new?error=time-format')

  // 3. 시작 시각은 지금(서버 시각) 이후
  if (startsAt.getTime() <= Date.now()) redirect('/contests/new?error=past')

  // 4. 길이 6분 이상 24시간 이하
  const length = endsAt.getTime() - startsAt.getTime()
  if (length < MIN_MS || length > MAX_MS) redirect('/contests/new?error=length')

  // 5. 저장(setter_id는 브라우저 값이 아니라 로그인한 사용자)
  const id = await insertContest({ setterId: user.id, title, startsAt, endsAt })
  redirect(`/contests/${id}`)
}
