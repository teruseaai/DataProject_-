// 출제자의 응시 목록 읽기 (서버 전용, PLAN 단계 27)
// 근거: DESIGN 6.11(그 대회의 출제자에게만, 응시마다 display_name과 leave-count), R-LV-3, DESIGN 7.1
// - 부르는 쪽(page.tsx)이 checkOwner로 「그 대회의 출제자」인지 먼저 확인한 뒤에만 부른다.
// - 돌려주는 것은 표시 이름과 이탈 횟수뿐이다. 이메일, user_id, 답안, 정답, 점수는 읽지도 돌려주지도 않는다.
// - 열 목록은 고정된 글자로 쓰고, 결과는 as로 바꾸지 않고 칸마다 꺼낸다(지난 빌드 오류 ②를 피함).
import 'server-only'

import { createAdminClient } from './admin'

export type AttemptListRow = { name: string; leaveCount: number }

export async function listAttemptsForOwner(contestId: string): Promise<AttemptListRow[]> {
  const admin = createAdminClient()

  const { data: attempts, error } = await admin
    .from('qz_attempts')
    .select('player_id, leave_count')
    .eq('contest_id', contestId)
  if (error) throw new Error('응시 목록을 읽지 못했습니다.')

  const rows = (attempts ?? []).map((a) => ({
    playerId: String(a.player_id),
    leaveCount: typeof a.leave_count === 'number' ? a.leave_count : 0,
  }))
  if (rows.length === 0) return []

  const { data: profiles, error: pErr } = await admin
    .from('qz_profiles')
    .select('user_id, display_name')
    .in(
      'user_id',
      rows.map((r) => r.playerId),
    )
  if (pErr) throw new Error('응시자 이름을 읽지 못했습니다.')

  const names = new Map<string, string>()
  for (const p of profiles ?? []) names.set(String(p.user_id), String(p.display_name))

  // 여기서 player_id를 버리고 이름과 이탈 횟수만 남긴다.
  return rows.map((r) => ({ name: names.get(r.playerId) ?? '', leaveCount: r.leaveCount }))
}
