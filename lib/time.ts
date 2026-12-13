// 시각 해석과 표시 (PLAN 단계 16)
// 근거: DESIGN 2절(시각 입력 해석: 시간대 없으면 +09:00), R-CON-6
// - 'server-only'는 붙이지 않는다. 키나 DB를 쓰지 않는 계산 함수뿐이다.

// contest-starts, contest-ends 값을 Date로 바꾼다. 형식이 맞지 않으면 null.
// - 시간대 없음: 2026-12-15T09:00 또는 2026-12-15T09:00:00 → 한국 시각(+09:00)으로 읽는다.
// - 시간대 있음: 2026-12-15T09:00:00+09:00, ...Z → 그대로 읽는다.
export function parseKstInput(raw: string): Date | null {
  const value = raw.trim()
  const noZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/
  const withZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/

  let text: string
  if (noZone.test(value)) {
    text = `${value}${value.length === 16 ? ':00' : ''}+09:00`
  } else if (withZone.test(value)) {
    text = value
  } else {
    return null
  }

  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

// 화면에 보일 한국 시각 글자. 예: 2026. 12. 15. 오전 9:00
export function formatKst(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
