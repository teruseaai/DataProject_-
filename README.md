# 공정한 온라인 퀴즈 대회 웹 앱

출제자가 퀴즈 대회를 열고, 응시자가 제한 시간 5분 안에 문항을 풀며, 앱이 순위표를 보여 주는 웹 앱입니다.

## 앱 주소

https://data-project-liart.vercel.app/

## 쓰는 법

### 출제자
1. `/login`에서 이메일·비밀번호나 깃허브로 로그인합니다. 처음 로그인하면 역할 선택 화면(`/role`)에서 「출제자로 시작하기」를 고릅니다. 역할은 한 번 고르면 바꿀 수 없습니다.
2. 첫 화면의 「대회 개최」에서 대회 이름과 시작·종료 시각(한국 시각, 길이 6분 이상 24시간 이하)을 넣어 저장합니다.
3. 대회 화면에서 자료를 저장하고, 문항을 직접 넣거나 「AI 초안 만들기」로 초안을 만든 뒤 카드의 「승인」을 누릅니다(시작 시각 전까지만). 「응시 목록」에서 응시마다 화면을 벗어난 횟수를 봅니다.

### 응시자
1. 로그인한 뒤 처음이면 `/role`에서 「응시자로 시작하기」를 고릅니다.
2. 진행 중인 대회 화면에서 「응시 시작」을 누르고, 한 화면에 나온 문항의 답을 골라 5분 안에 「답안 제출」을 누릅니다. 중간에 나갔다 와도 「이어 풀기」로 같은 응시를 이어 풉니다.
3. 대회 화면의 「내 답안」에서 점수를 보고, 정답은 대회 종료 5분 뒤에 봅니다. 「순위표」에서 순위를 봅니다.

### 외부인(로그인하지 않은 사람)
1. 첫 화면에서 대회 목록(시작 전·진행 중·끝난 대회 모두)을 봅니다.
2. 대회 이름을 눌러 대회 화면에서 이름과 시작·종료 시각을 봅니다.
3. 대회 화면의 「순위표」에서 순위표를 봅니다.

## 접근 제한 방식

**강의 7장 방식**을 씁니다(자세한 것은 `docs/DESIGN.md` 3.5절).

- 브라우저는 DB에 직접 접근하지 않습니다. 모든 `qz_` 테이블의 읽기·쓰기는 Next.js 서버 코드(서버 컴포넌트, 서버 액션, 라우트 핸들러)가 합니다.
- 서버 코드가 로그인한 사용자와 역할, 소유자, 서버 시각을 확인한 뒤 필요한 열만 골라 보냅니다. 예를 들어 정답과 근거는 응시자에게 보내지 않고, 내 답안의 정답은 정답 공개 시각(종료 시각 + 5분) 뒤에만 DB에서 읽습니다.
- 모든 `qz_` 테이블에 RLS를 켜고 정책은 두지 않았습니다. 공개된 publishable 키로 테이블에 직접 보내는 요청을 막기 위해서입니다.
- `db/schema.sql`에서 테이블 권한은 서버용 역할 `service_role`에만 줍니다(`GRANT … TO service_role`). 서버 코드는 secret 키로 접속하며, 이 키는 서버 환경 변수에만 둡니다.

## 바꾼 DB 구조

공고 2.7.3항(`docs/PRD.md` 6절)의 최소 구조에서 바꾸거나 더한 것입니다. 목록에 있는 테이블과 열의 이름은 바꾸지 않았고, `qz_profiles.role`도 옮기지 않았습니다. DB 정의 전체는 `db/schema.sql`에 있습니다.

### 더한 테이블

| 테이블 | 열 | 쓰임 |
|---|---|---|
| `qz_contest_sources` | `contest_id` (uuid, PK, `qz_contests(id)` 참조), `source_text` (text, NOT NULL) | 대회의 자료(출제자가 붙여 넣은 글). 대회마다 1행. 외부인도 읽는 `qz_contests`와 나누어 두었습니다. |

### 더한 열

| 테이블 | 더한 열 | 쓰임 |
|---|---|---|
| `qz_questions` | `criterion` (text, NULL 허용) | 판단 기준 |
| `qz_questions` | `evidence` (text, NULL 허용) | 근거 문장 |
| `qz_questions` | `evidence_source` (text, NULL 허용) | 근거의 출처 |
| `qz_attempts` | `is_late` (boolean, NOT NULL, 기본값 false) | 지각 제출 기록 |
| `qz_attempts` | `leave_count` (integer, NOT NULL, 기본값 0, 0 이상) | 응시 화면을 벗어난 횟수 |
| `qz_attempts` | `question_order` (uuid[], NOT NULL) | 이 응시에 보일 문항 순서(섞은 순서) |
| `qz_attempts` | `choice_orders` (jsonb, NOT NULL) | 문항별 선택지 순서(섞은 순서) |

### 열의 형

| 테이블.열 | 형 |
|---|---|
| `qz_questions.choices` | text[] (선택지 4개, 섞기 전 순서) |
| `qz_questions.correct_choice`, `qz_responses.choice` | smallint (1~4, 섞기 전 순서의 번호) |

### 그 밖에 `db/schema.sql`에 둔 것

- 제약: `role IN ('setter','player')`, 대회 길이 6분 이상 24시간 이하, 선택지 4개·번호 1~4, `qz_attempts`의 UNIQUE(`contest_id`, `player_id`), `qz_responses`의 PK(`attempt_id`, `question_id`), `leave_count >= 0`
- 기본값: `qz_contests.id`, `qz_questions.id`, `qz_attempts.id`에 `gen_random_uuid()`, `qz_questions.approved`에 false
- 모든 `qz_` 테이블에 RLS 켜기(정책 없음), `service_role`에 테이블 권한 주기

## 문서와 파일 경로

- PRD, 설계, 구현 계획, 시험 계획은 기본 경로에 있습니다: `docs/PRD.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/TEST-PLAN.md`
- 클로드 규칙: `CLAUDE.md`
- 서브에이전트: `.claude/agents/reviewer.md`
- 스킬: `.claude/skills/check-testids/SKILL.md`
- 커스텀 명령어: `.claude/commands/step-check.md`
- DB 정의: `db/schema.sql`
