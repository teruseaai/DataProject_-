// AI 초안의 핵심 처리 (PLAN 단계 20) — 키를 읽지 않는 함수만 둔다
// 근거: DESIGN 6.4(AI 초안), R-AI-1~2
// - 키와 모델 목록은 부르는 쪽(lib/openrouter.ts, 서버 전용)이 넘긴다. 이 파일은 환경 변수를 읽지 않는다.
// - 오류를 기록할 때 키, 요청 머리글, 응답 본문은 싣지 않는다.

export type AiDraft = {
  body: string
  choices: [string, string, string, string]
  correctChoice: number
  criterion: string | null
  evidence: string | null
  evidenceSource: string | null
}

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
export const PER_MODEL_TIMEOUT_MS = 20_000 // 모델 하나에 주는 시간
export const TOTAL_BUDGET_MS = 50_000 // 모든 모델을 합친 시간. 넘으면 다음 모델을 시도하지 않는다.

// 환경 변수 OPENROUTER_MODELS("a,b,c")를 앞에서부터 차례대로 쓸 목록으로 바꾼다.
export function parseModelList(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => m !== '')
}

export function buildMessages(sourceText: string) {
  const system = [
    '너는 퀴즈 대회의 4지선다 문항 초안을 1개 만든다.',
    '아래 규칙을 지키고, 설명 없이 JSON 객체 하나만 출력한다.',
    '{"body": 문항 본문, "choices": [선택지 4개], "correct": 정답 번호(1~4 정수), "criterion": 판단 기준 또는 null, "evidence": 근거 문장, "evidence_source": 근거의 출처}',
    '1. 문항은 아래 자료에 있는 내용만으로 만든다.',
    '2. choices는 정확히 4개이고, 서로 다른 글이어야 한다.',
    '3. evidence는 자료에 있는 문장 하나를 글자, 띄어쓰기, 문장 부호까지 하나도 바꾸지 말고 그대로 복사한다. 요약하거나 고쳐 쓰지 않는다. 줄이 바뀌는 곳을 넘어가지 않게 한 줄 안에서 고른다.',
    '4. 본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 들어가면 criterion에 무엇으로 잰 것인지, 언제 기준인지 적는다. 들어가지 않으면 null로 둔다.',
    '5. evidence_source에는 자료에 출처가 적혀 있으면 그 출처를, 없으면 "출제자가 붙여 넣은 대회 자료"라고 적는다. 출처를 지어내지 않는다.',
  ].join('\n')

  return [
    { role: 'system', content: system },
    { role: 'user', content: `자료:\n<<<\n${sourceText}\n>>>` },
  ]
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const optStr = (v: unknown) => {
  const s = str(v)
  return s === '' ? null : s
}

// 모델이 돌려준 글에서 JSON을 꺼내 형식을 검사한다. 맞지 않으면 null(= 그 모델은 실패).
export function parseDraft(content: unknown): AiDraft | null {
  if (typeof content !== 'string') return null
  const start = content.indexOf('{')
  const end = content.lastIndexOf('}')
  if (start < 0 || end <= start) return null

  let obj: any
  try {
    obj = JSON.parse(content.slice(start, end + 1))
  } catch {
    return null
  }

  const body = str(obj?.body)
  const choices = Array.isArray(obj?.choices) ? obj.choices.map(str) : []
  const correct = Number(obj?.correct)

  if (body === '') return null
  if (choices.length !== 4 || choices.some((c: string) => c === '')) return null
  if (!Number.isInteger(correct) || correct < 1 || correct > 4) return null

  return {
    body,
    choices: choices as [string, string, string, string],
    correctChoice: correct,
    criterion: optStr(obj?.criterion),
    evidence: optStr(obj?.evidence),
    evidenceSource: optStr(obj?.evidence_source),
  }
}

// 줄바꿈 표기만 자료에 맞춘다.
// - 화면 글상자로 저장한 자료는 줄바꿈이 \r\n이고, 모델은 보통 \n으로 돌려준다.
// - 근거 문장의 줄바꿈 표기(\n ↔ \r\n)만 바꿔 보아 자료에 그대로 있으면 그 표기를 쓴다.
// - 그 밖의 글자는 바꾸지 않는다. 맞는 것이 없으면 모델이 준 그대로 저장하고, 승인 검사(단계 19)가 막는다.
export function alignEvidenceLineBreaks(evidence: string | null, sourceText: string): string | null {
  if (evidence == null) return null
  const candidates = [
    evidence,
    evidence.replace(/\r?\n/g, '\r\n'),
    evidence.replace(/\r\n/g, '\n'),
  ]
  return candidates.find((c) => sourceText.includes(c)) ?? evidence
}

type FetchFn = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>

// 모델을 앞에서부터 차례로 시도한다. 성공하면 초안, 모두 실패하면 null.
export async function tryModels(opts: {
  fetchFn: FetchFn
  apiKey: string
  models: string[]
  sourceText: string
  log?: (msg: string) => void
  now?: () => number
}): Promise<AiDraft | null> {
  const { fetchFn, apiKey, models, sourceText } = opts
  const log = opts.log ?? (() => {})
  const now = opts.now ?? Date.now
  const startedAt = now()

  for (const model of models) {
    const left = TOTAL_BUDGET_MS - (now() - startedAt)
    if (left <= 0) {
      log('[ai-draft] 전체 시간 초과로 남은 모델을 시도하지 않음')
      break
    }
    try {
      const res = await fetchFn(OPENROUTER_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: buildMessages(sourceText), temperature: 0.2 }),
        signal: AbortSignal.timeout(Math.min(PER_MODEL_TIMEOUT_MS, left)),
      })
      if (!res.ok) {
        log(`[ai-draft] 모델 ${model} 실패: HTTP ${res.status}`)
        continue
      }
      const data = await res.json()
      const parsed = parseDraft(data?.choices?.[0]?.message?.content)
      if (!parsed) {
        log(`[ai-draft] 모델 ${model} 실패: 응답 형식이 맞지 않음`)
        continue
      }
      return { ...parsed, evidence: alignEvidenceLineBreaks(parsed.evidence, sourceText) }
    } catch (e) {
      const name = e instanceof Error ? e.name : 'Error'
      log(`[ai-draft] 모델 ${model} 실패: ${name === 'TimeoutError' ? '시간 초과' : '네트워크 오류'}`)
    }
  }
  return null
}
