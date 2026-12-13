// 오픈라우터 호출 (서버 전용, PLAN 단계 20)
// 근거: DESIGN 6.4-3, 6.4-5(키는 서버 환경 변수에서만), DESIGN 9절(OPENROUTER_API_KEY, OPENROUTER_MODELS), R-TECH-3
// - 'server-only' 때문에 브라우저 코드에서 이 파일을 가져오면 빌드가 실패한다.
// - 모델 이름은 코드에 넣지 않고 OPENROUTER_MODELS에서 읽는다.
import 'server-only'

import { tryModels, parseModelList, type AiDraft } from './ai-draft-core'

export async function requestAiDraft(sourceText: string): Promise<AiDraft | null> {
  const apiKey = process.env.OPENROUTER_API_KEY
  const models = parseModelList(process.env.OPENROUTER_MODELS)

  // 값이 없으면 실패로 처리한다(값은 기록하지 않고 변수 이름만 남김).
  if (!apiKey) {
    console.error('[ai-draft] 환경 변수 OPENROUTER_API_KEY가 없음')
    return null
  }
  if (models.length === 0) {
    console.error('[ai-draft] 환경 변수 OPENROUTER_MODELS가 비어 있음')
    return null
  }

  return tryModels({
    fetchFn: fetch,
    apiKey,
    models,
    sourceText,
    log: (msg) => console.error(msg),
  })
}
