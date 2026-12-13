// /contests/[id] 화면: 대회 화면 (PLAN 단계 15, 17, 18, 19, 20, 21, 25, 26, 27)
// - MSG_TEXT의 blocked: true 항목은 result 표지로 보인다(「막힘」 또는 「실패」로 시작).
// 근거: DESIGN 4절(/contests/[id], 모두 볼 수 있음, 아래 역할별 영역), R-CON-2, R-ROLE-3
// - 누구나 이름과 시작·종료 시각을 본다.
// - 그 대회의 출제자에게만 출제자 영역(자료, 문항 넣기, 초안 카드)을 보인다. 자료·정답·근거는 다른 사람에게 보내지 않는다(R-SC-3).
// - 역할이 player인 사용자에게 응시자 영역(응시 시작 또는 이어 풀기)을 보인다(단계 21).
// - 내 답안과 순위표는 대회 화면에 두지 않고 링크로 간다(DESIGN 4절, PRD 4절): my-answers-link(응시자), leaderboard-link(모두).
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { getContest } from '../../../lib/supabase/contests'
import { getCurrentUser } from '../../../lib/supabase/auth'
import { checkOwner } from '../../../lib/supabase/setter-area'
import { formatKst } from '../../../lib/time'
import { getMyRole } from '../../../lib/supabase/profile'
import SetterArea from './setter-area'
import PlayerArea from './player-area'

// 저장 뒤 안내. 주소에 실린 값은 이 목록의 글만 보인다(임의의 글을 화면에 싣지 않음).
const MSG_TEXT: Record<string, { text: string; blocked: boolean }> = {
  'not-owner': { text: '막힘: 이 대회의 출제자만 할 수 있습니다.', blocked: true },
  started: { text: '막힘: 대회가 시작되어 자료와 문항을 고칠 수 없습니다.', blocked: true },
  'source-empty': { text: '자료를 넣어 주세요.', blocked: false },
  'source-saved': { text: '자료를 저장했습니다.', blocked: false },
  'q-body': { text: '본문을 넣어 주세요.', blocked: false },
  'q-choices': { text: '선택지 4개를 모두 넣어 주세요.', blocked: false },
  'q-correct': { text: '정답 번호는 1~4 가운데 하나여야 합니다.', blocked: false },
  'q-saved': { text: '문항을 초안으로 저장했습니다. 승인한 문항만 대회에 쓰입니다.', blocked: false },
  // 단계 19: 승인 결과(DESIGN 7.2)
  'a-ok': { text: '승인했습니다.', blocked: false },
  'a-not-found': { text: '막힘: 이 대회의 문항이 아닙니다.', blocked: true },
  'a-already': { text: '막힘: 이미 승인한 문항입니다.', blocked: true },
  'a-criterion': { text: '막힘: 최상급 표현(가장·최초·최고·제일·최대·최소)이 있으면 판단 기준을 적어야 합니다.', blocked: true },
  'a-evidence-empty': { text: '막힘: 근거 문장을 적어야 합니다.', blocked: true },
  'a-no-source': { text: '막힘: 대회의 자료가 없어 근거 문장을 확인할 수 없습니다. 자료를 먼저 저장해 주세요.', blocked: true },
  'a-evidence-not-in-source': { text: '막힘: 근거 문장이 대회의 자료에 그대로 들어 있지 않습니다.', blocked: true },
  'a-evidence-source': { text: '막힘: 근거의 출처를 적어야 합니다.', blocked: true },
  'a-choices-duplicate': { text: '막힘: 선택지 4개가 서로 달라야 합니다(앞뒤 공백은 지우고 비교).', blocked: true },
  // 단계 20: AI 초안(R-AI-2: 실패하면 result가 「실패」로 시작하고 손으로 넣는 칸을 안내)
  'ai-ok': { text: 'AI 초안을 만들었습니다. 문항 목록에서 확인하고 승인해 주세요.', blocked: false },
  'ai-failed': {
    text: '실패: AI 초안을 만들지 못했습니다. 아래 「문항 넣기」 칸(본문, 선택지, 정답, 판단 기준, 근거 문장, 근거의 출처)에 직접 넣어 등록해 주세요.',
    blocked: true,
  },
  // 단계 21: 응시 시작(DESIGN 6.6)
  'at-not-player': { text: '막힘: 응시자만 응시를 시작할 수 있습니다.', blocked: true },
  'at-own': { text: '막힘: 자기가 만든 대회에는 응시할 수 없습니다.', blocked: true },
  'at-done': { text: '막힘: 이 대회에는 이미 응시했습니다. 응시는 한 번만 할 수 있습니다.', blocked: true },
  'at-before': { text: '막힘: 대회가 아직 시작하지 않았습니다.', blocked: true },
  'at-ended': { text: '막힘: 대회가 끝났습니다.', blocked: true },
  'at-count': { text: '막힘: 승인된 문항이 5개 이상 20개 이하일 때만 응시를 시작할 수 있습니다.', blocked: true },
}

export default async function ContestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ msg?: string }>
}) {
  await connection() // 요청마다 DB에서 새로 읽는다.

  const { id } = await params
  const contest = await getContest(id)
  if (!contest) notFound()

  const { msg } = await searchParams
  const message = msg ? MSG_TEXT[msg] : undefined

  // 출제자 영역을 보일지 서버에서 정한다.
  const user = await getCurrentUser()
  const owner = user ? await checkOwner(contest.id, user.id) : null
  // 'started' in owner: strict가 꺼져 있어도 두 경우(출제자 확인 성공·실패)를 TypeScript가 나눠 준다.
  const ownerOk = owner !== null && 'started' in owner ? owner : null

  // 응시자 영역을 보일지 서버에서 정한다(역할이 player일 때만).
  const role = user ? await getMyRole(user.id) : null

  return (
    <main>
      <h1>{contest.title}</h1>
      <p>시작 시각: {formatKst(contest.starts_at)} (한국 시각)</p>
      <p>종료 시각: {formatKst(contest.ends_at)} (한국 시각)</p>

      {message &&
        (message.blocked ? (
          <p data-testid="result" role="alert">
            {message.text}
          </p>
        ) : (
          <p role="status">{message.text}</p>
        ))}

      {ownerOk && <SetterArea contestId={contest.id} started={ownerOk.started} />}

      {/* 단계 27: 그 대회의 출제자에게 「응시 목록」 링크(DESIGN 4절, PRD 4절: 링크 글자는 「응시 목록」). 실제로 막는 일은 응시 목록 화면의 서버가 한다. */}
      {ownerOk && (
        <p>
          <a href={`/contests/${contest.id}/attempts`}>응시 목록</a>
        </p>
      )}

      {user && role === 'player' && <PlayerArea contestId={contest.id} userId={user.id} />}

      {/* 단계 25: 내 답안 링크(응시자에게). 남의 답안은 그 화면의 서버가 막는다. */}
      {user && role === 'player' && (
        <p>
          <a data-testid="my-answers-link" href={`/contests/${contest.id}/my-answers`}>
            내 답안
          </a>
        </p>
      )}

      {/* 단계 26: 순위표 링크(외부인도 볼 수 있음) */}
      <p>
        <a data-testid="leaderboard-link" href={`/contests/${contest.id}/leaderboard`}>
          순위표
        </a>
      </p>

      <p>
        <a href="/">첫 화면으로 돌아가기</a>
      </p>
    </main>
  )
}
