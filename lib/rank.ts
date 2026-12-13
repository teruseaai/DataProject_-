// 순위 매기기 (PLAN 단계 26) — DB나 키를 쓰지 않는 순수 함수
// 근거: DESIGN 6.10-2·3, R-LB-3(점수 높은 순, 같으면 걸린 시간 짧은 순), R-LB-4(점수·시간이 모두 같으면 같은 순위, 다음 순위는 건너뜀: 1, 1, 3)
// - 점수와 걸린 시간이 모두 같은 사람들 사이의 순서는 문서에 정해져 있지 않다. 정렬 전 순서를 그대로 둔다(안정 정렬).

export type Entry = { name: string; score: number; elapsed: number }
export type RankedEntry = Entry & { rank: number }

export function rankEntries(entries: readonly Entry[]): RankedEntry[] {
  const sorted = [...entries].sort((a, b) => b.score - a.score || a.elapsed - b.elapsed)
  const out: RankedEntry[] = []
  sorted.forEach((e, i) => {
    const prev = out[i - 1]
    const rank = prev && prev.score === e.score && prev.elapsed === e.elapsed ? prev.rank : i + 1
    out.push({ ...e, rank })
  })
  return out
}

// 걸린 시간(초): submitted_at − started_at, 소수점 아래 버림(R-SC-2, DESIGN 2절)
export function elapsedSeconds(startedAt: string, submittedAt: string): number {
  return Math.floor((new Date(submittedAt).getTime() - new Date(startedAt).getTime()) / 1000)
}
