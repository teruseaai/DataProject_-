// /contests/new 화면: 대회 개최 양식 (PLAN 단계 16)
// 근거: DESIGN 4절(/contests/new, 출제자), PRD 5절(contest-title, contest-starts, contest-ends, contest-save)
// - 로그인하지 않았으면 /login으로 보낸다.
// - 출제자가 아니면(응시자, 역할 없음) 양식을 보이지 않는다. 서버 액션도 따로 막는다.
import { redirect } from 'next/navigation'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { getMyRole } from '../../../lib/supabase/profile'
import { createContest } from './actions'

const ERROR_TEXT: Record<string, string> = {
  blocked: '막힘: 출제자만 대회를 개최할 수 있습니다.',
  title: '대회 이름을 넣어 주세요.',
  'time-format': '시작 시각과 종료 시각을 모두 넣어 주세요.',
  past: '시작 시각은 지금 이후여야 합니다.',
  length: '대회 길이는 6분 이상 24시간 이하여야 합니다.',
}

export default async function NewContestPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')

  const role = await getMyRole(user.id)
  const { error } = await searchParams
  const errorText = error ? ERROR_TEXT[error] : undefined

  if (role !== 'setter') {
    return (
      <main>
        <h1>대회 개최</h1>
        <p role="alert">{ERROR_TEXT.blocked}</p>
        <p>
          <a href="/">첫 화면으로 돌아가기</a>
        </p>
      </main>
    )
  }

  return (
    <main>
      <h1>대회 개최</h1>
      <p>시각은 한국 시각으로 넣습니다. 대회 길이는 6분 이상 24시간 이하입니다.</p>

      {errorText && <p role="alert">{errorText}</p>}

      <form action={createContest}>
        <p>
          <label>
            대회 이름
            <br />
            <input data-testid="contest-title" type="text" name="title" required />
          </label>
        </p>
        <p>
          <label>
            시작 시각
            <br />
            <input data-testid="contest-starts" type="datetime-local" name="starts" required />
          </label>
        </p>
        <p>
          <label>
            종료 시각
            <br />
            <input data-testid="contest-ends" type="datetime-local" name="ends" required />
          </label>
        </p>
        <button data-testid="contest-save" type="submit">
          저장
        </button>
      </form>

      <p>
        <a href="/">첫 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
