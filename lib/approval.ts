// 승인 검사 규칙 (PLAN 단계 19) — DB나 키를 쓰지 않는 순수 함수
// 근거: DESIGN 7.2의 2~5번(1번 「출제자·시작 전」은 서버 액션이 checkOwner로 먼저 확인), 공고 2.5-3, R-Q-5a~d
// - 하나라도 어기면 그 사유 코드를 돌려준다. 모두 지키면 null.
// - 검사 순서는 DESIGN 7.2의 번호 순서다.

// 공고 2.5-3의 최상급 표현 6개
export const SUPERLATIVES = ['가장', '최초', '최고', '제일', '최대', '최소'] as const

export type ApprovalFailure =
  | 'criterion' // 2. 최상급 표현이 있는데 판단 기준이 비어 있음
  | 'evidence-empty' // 3. 근거 문장이 비어 있음
  | 'no-source' // 3. 대회의 자료가 없음(근거 문장을 비교할 수 없음)
  | 'evidence-not-in-source' // 3. 근거 문장이 자료에 그대로 들어 있지 않음
  | 'evidence-source' // 4. 근거의 출처가 비어 있음
  | 'choices-duplicate' // 5. 선택지 4개가 서로 다르지 않음(앞뒤 공백을 지운 뒤 비교)

export type ApprovalInput = {
  body: string
  choices: string[]
  criterion: string | null
  evidence: string | null
  evidence_source: string | null
}

const isBlank = (v: string | null | undefined) => v == null || v.trim() === ''

export function checkApproval(q: ApprovalInput, sourceText: string | null): ApprovalFailure | null {
  // 2. 본문이나 선택지에 최상급 표현이 있으면 판단 기준이 비어 있지 않아야 한다.
  const texts = [q.body, ...q.choices]
  const hasSuperlative = texts.some((t) => SUPERLATIVES.some((w) => t.includes(w)))
  if (hasSuperlative && isBlank(q.criterion)) return 'criterion'

  // 3. 근거 문장이 비어 있지 않고, 그 대회의 자료 안에 「그대로」 들어 있어야 한다.
  //    「그대로」이므로 대소문자·공백을 바꾸지 않고 글자 그대로 찾는다.
  if (isBlank(q.evidence)) return 'evidence-empty'
  if (isBlank(sourceText)) return 'no-source'
  if (!(sourceText as string).includes(q.evidence as string)) return 'evidence-not-in-source'

  // 4. 근거의 출처가 비어 있지 않아야 한다.
  if (isBlank(q.evidence_source)) return 'evidence-source'

  // 5. 선택지 4개가 서로 달라야 한다. 각 선택지의 앞뒤 공백을 지운 뒤 비교한다(DESIGN 8절 결정).
  const trimmed = q.choices.map((c) => c.trim())
  if (trimmed.length !== 4 || new Set(trimmed).size !== 4) return 'choices-duplicate'

  return null
}
