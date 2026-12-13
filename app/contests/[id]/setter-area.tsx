// 대회 화면의 출제자 영역 (PLAN 단계 17·18·19·20) — 서버 컴포넌트
// 근거: DESIGN 4절(출제자 영역: 자료 칸과 저장, 문항 넣기 양식, 초안 카드 목록과 승인 단추), DESIGN 4.1(초안 카드), R-Q-7, R-Q-8, R-BLK-1
// - 부르는 쪽(page.tsx)이 「그 대회의 출제자」인지 확인한 뒤에만 이 컴포넌트를 보인다.
// - 시작 뒤에는 양식과 승인 단추를 보이지 않는다. 서버 액션도 따로 막는다.
// - 승인 단추(question-approve)는 초안 카드마다 1개, 승인한 문항 카드에는 두지 않는다(R-Q-8).
import { getSourceText, listQuestionsForOwner } from '../../../lib/supabase/setter-area'
import { saveSource, saveQuestion } from './actions'
import { approveQuestion } from './approve-action'
import { aiDraft } from './ai-action'

export default async function SetterArea({ contestId, started }: { contestId: string; started: boolean }) {
  const [sourceText, questions] = await Promise.all([
    getSourceText(contestId),
    listQuestionsForOwner(contestId),
  ])

  return (
    <section>
      <h2>출제자 영역</h2>

      {started ? (
        // 양식을 숨기는 것으로 막는다(R-BLK-1). result 표지는 서버 액션이 막았을 때 page.tsx에서만 붙여, 한 화면에 result가 둘 생기지 않게 한다.
        <p>대회가 시작되어 자료와 문항을 고칠 수 없습니다.</p>
      ) : (
        <>
          {/* 단계 17: 자료 */}
          <form action={saveSource.bind(null, contestId)}>
            <h3>대회의 자료</h3>
            <p>
              <textarea
                data-testid="source-text"
                name="source_text"
                rows={8}
                cols={60}
                defaultValue={sourceText}
              />
            </p>
            <button data-testid="source-save" type="submit">
              자료 저장
            </button>{' '}
            {/* 단계 20: 같은 양식이라 source-text의 글이 함께 서버로 간다(DESIGN 6.4-1). */}
            <button data-testid="ai-draft" type="submit" formAction={aiDraft.bind(null, contestId)}>
              AI 초안 만들기
            </button>
            <p>AI 초안은 초안으로만 저장되고, 승인 검사를 거쳐야 대회에 쓰입니다.</p>
          </form>

          {/* 단계 18: 문항 넣기 양식(카드 목록과 떨어진 곳에 1개, DESIGN 4.1) */}
          <form action={saveQuestion.bind(null, contestId)}>
            <h3>문항 넣기</h3>
            <p>
              <label>
                본문
                <br />
                <textarea data-testid="question-body" name="body" rows={3} cols={60} required />
              </label>
            </p>
            {[1, 2, 3, 4].map((n) => (
              <p key={n}>
                <label>
                  선택지 {n}{' '}
                  <input data-testid={`question-choice-${n}`} type="text" name={`choice_${n}`} required />
                </label>
              </p>
            ))}
            <p>
              <label>
                정답 번호(1~4){' '}
                <input data-testid="question-correct" type="number" name="correct" min={1} max={4} required />
              </label>
            </p>
            <p>
              <label>
                판단 기준(최상급 표현이 있으면 승인 때 필요)
                <br />
                <textarea data-testid="question-criterion" name="criterion" rows={2} cols={60} />
              </label>
            </p>
            <p>
              <label>
                근거 문장(자료에서 그대로 따옴)
                <br />
                <textarea data-testid="question-evidence" name="evidence" rows={2} cols={60} />
              </label>
            </p>
            <p>
              <label>
                근거의 출처
                <br />
                <input data-testid="question-evidence-source" type="text" name="evidence_source" />
              </label>
            </p>
            <button data-testid="question-save" type="submit">
              문항 저장(초안)
            </button>
          </form>
        </>
      )}

      {/* 초안 카드 목록: 초안 1개 = 카드 1개, 본문은 글자로(DESIGN 4.1, R-Q-7) */}
      <h3>문항 목록</h3>
      {questions.length === 0 ? (
        <p>아직 문항이 없습니다.</p>
      ) : (
        questions.map((q) => (
          <article key={q.id} style={{ border: '1px solid #999', padding: '8px', margin: '8px 0' }}>
            <p>{q.body}</p>
            <ol>
              {q.choices.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ol>
            <p>정답 번호: {q.correct_choice}</p>
            <p>판단 기준: {q.criterion ?? '(없음)'}</p>
            <p>근거 문장: {q.evidence ?? '(없음)'}</p>
            <p>근거의 출처: {q.evidence_source ?? '(없음)'}</p>
            <p>상태: {q.approved ? '승인됨' : '초안'}</p>
            {/* 단계 19: 초안이고 시작 전일 때만 승인 단추 1개 */}
            {!q.approved && !started && (
              <form action={approveQuestion.bind(null, contestId, q.id)}>
                <button data-testid="question-approve" type="submit">
                  승인
                </button>
              </form>
            )}
          </article>
        ))
      )}
    </section>
  )
}
