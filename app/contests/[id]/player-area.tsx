// 대회 화면의 응시자 영역 (PLAN 단계 21) — 서버 컴포넌트
// 근거: DESIGN 4절(응시자 영역: 응시 시작 단추 또는 이어 풀기 단추, start-attempt는 새 응시에만), R-AT-4, PRD 5절 start-attempt
// - 부르는 쪽(page.tsx)이 「역할이 player」인지 확인한 뒤에만 보인다.
// - 시작 전·종료 뒤·문항 수 등은 화면에서 숨기지 않고, 누르면 서버가 막아 result에 「막힘」을 보인다(R-BLK-1 세 방식 가운데 하나).
import { getMyAttempt } from '../../../lib/supabase/attempts'
import { startAttempt } from './attempt-action'

export default async function PlayerArea({ contestId, userId }: { contestId: string; userId: string }) {
  const attempt = await getMyAttempt(contestId, userId)

  return (
    <section>
      <h2>응시</h2>
      {attempt === null && (
        <form action={startAttempt.bind(null, contestId)}>
          <p>응시는 대회마다 한 번입니다. 시작하면 5분 안에 제출해야 합니다.</p>
          <button data-testid="start-attempt" type="submit">
            응시 시작
          </button>
        </form>
      )}
      {attempt !== null && attempt.submitted_at === null && (
        <p>
          {/* 이어 풀기: start-attempt 표지를 붙이지 않는다(PRD 5절) */}
          <a href={`/contests/${contestId}/attempt`}>이어 풀기</a>
        </p>
      )}
      {attempt !== null && attempt.submitted_at !== null && <p>이 대회에는 이미 답안을 제출했습니다.</p>}
    </section>
  )
}
