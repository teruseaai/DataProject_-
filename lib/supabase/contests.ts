// qz_contests 읽기·만들기 (서버 전용, PLAN 단계 15·16)
// 근거: DESIGN 3.5(qz_ 테이블은 서버 코드만), DESIGN 6.2(대회 개최), R-CON-1~4, R-ROLE-3
// - 외부인에게도 보이는 정보만 고른다: id, title, starts_at, ends_at.
//   setter_id 같은 사용자 정보는 보내지 않는다.
import 'server-only'

import { createAdminClient } from './admin'

export type ContestSummary = {
  id: string
  title: string
  starts_at: string
  ends_at: string
}

const PUBLIC_COLUMNS = 'id, title, starts_at, ends_at'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// 첫 화면 목록: 시작 전·진행 중·끝난 대회 모두, 개수 제한 없이(PRD 4절).
export async function listContests(): Promise<ContestSummary[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contests')
    .select(PUBLIC_COLUMNS)
    .order('starts_at', { ascending: false })

  if (error) throw new Error('대회 목록을 읽지 못했습니다.')
  return (data ?? []) as ContestSummary[]
}

// 대회 화면: 한 대회. 없거나 id 형식이 틀리면 null.
export async function getContest(id: string): Promise<ContestSummary | null> {
  if (!UUID.test(id)) return null
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('qz_contests')
    .select(PUBLIC_COLUMNS)
    .eq('id', id)
    .maybeSingle()

  if (error) throw new Error('대회를 읽지 못했습니다.')
  return (data as ContestSummary | null) ?? null
}

// 대회 저장. 검사는 부르는 쪽(서버 액션)에서 먼저 하고, DB의 길이 CHECK가 한 번 더 막는다.
export async function insertContest(input: {
  setterId: string
  title: string
  startsAt: Date
  endsAt: Date
}): Promise<string> {
  const id = crypto.randomUUID()
  const admin = createAdminClient()
  const { error } = await admin.from('qz_contests').insert({
    id,
    setter_id: input.setterId,
    title: input.title,
    starts_at: input.startsAt.toISOString(),
    ends_at: input.endsAt.toISOString(),
  })
  if (error) throw new Error('대회를 저장하지 못했습니다.')
  return id
}
