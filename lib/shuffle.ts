// 섞기 (PLAN 단계 21) — 서버에서만 부른다(app/contests/[id]/attempt-action.ts)
// 근거: R-AT-10(응시자마다 문항 순서와 문항별 선택지 순서를 섞음), DESIGN 5.1 qz_attempts(question_order, choice_orders)
import { randomInt } from 'node:crypto'

// Fisher–Yates. 원본 배열은 바꾸지 않고 섞은 새 배열을 돌려준다.
export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1) // 0 ≤ j ≤ i
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 응시 하나의 순서를 만든다.
// - questionOrder: 보일 문항 id 순서
// - choiceOrders: 문항 id → 화면 1~4번 자리에 놓을 「섞기 전 선택지 번호」. 예: [3,1,4,2]
export function makeAttemptOrder(questionIds: readonly string[]): {
  questionOrder: string[]
  choiceOrders: Record<string, number[]>
} {
  const questionOrder = shuffle(questionIds)
  const choiceOrders: Record<string, number[]> = {}
  for (const id of questionOrder) choiceOrders[id] = shuffle([1, 2, 3, 4])
  return { questionOrder, choiceOrders }
}
