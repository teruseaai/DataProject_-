# 설계: 공정한 온라인 퀴즈 대회 웹 앱

- 근거 문서: `docs/PRD.md` (요구사항 번호 R-*), `docs/기말 과제 공고 261204.pdf` (절 번호)
- 이 문서는 PRD의 요구사항을 어떻게 만들지 정한다. PRD에 없는 기능은 넣지 않는다.
- **접근 제한 방식은 강의 7장 방식으로 정했다.** 모든 `qz_` 테이블에 RLS를 켜서 publishable 키로 직접 접근하는 것을 막는다(3.5). 결정 내용은 8절에 모았다.

---

## 1. 전체 구성

| 구성 요소 | 쓰는 것 | 근거 |
|---|---|---|
| 웹 앱 | Next.js (강의 7장 방식) | R-TECH-1 |
| 배포 | Vercel, 기본 브랜치의 Production 배포 | R-TECH-1 |
| DB | Supabase (Postgres), 테이블 이름은 모두 `qz_`로 시작 | PRD 6절 |
| 로그인 | Supabase Auth: 깃허브 로그인 + 이메일·비밀번호 로그인 | R-AUTH-1, R-AUTH-2 |
| AI 문항 초안 | 오픈라우터 API를 서버 코드에서 호출 | R-AI-1, R-TECH-3 |

```
브라우저 ──(화면, 요청)──▶ Next.js 서버 코드 (Vercel)
   │                          │  ├─▶ Supabase DB
   │                          │  └─▶ 오픈라우터 API (키는 서버 환경 변수에만)
   └──(publishable 키로 직접 요청)──▶ Supabase DB  ✕ RLS가 막음(정책 없음)
```

- 브라우저에서 Supabase 테이블로 직접 가는 경로는 쓰지 않는다. 모든 `qz_` 테이블의 읽기·쓰기는 Next.js 서버 코드를 거친다(3.5).
- 브라우저와 Supabase 사이 경로를 쓰지 않더라도 Supabase 주소와 publishable 키는 제출물로 공개된다(공고 4.1-3). 그러므로 **누구나 publishable 키로 Supabase에 직접 요청을 보낼 수 있다고 가정하고 설계한다.**

---

## 2. 시간 기준

| 항목 | 설계 | 근거 |
|---|---|---|
| 기준 시각 | 모든 시각 비교는 서버 쪽 시각으로 한다. 브라우저가 보낸 시각은 쓰지 않는다. DB의 `now()`를 기준으로 삼으면 서버 코드와 DB가 같은 시계를 쓴다. | R-AT-6 |
| 시각 저장 | `timestamptz`로 저장한다. | R-CON-6 |
| 시각 입력 해석 | contest-starts, contest-ends 값에 시간대가 없으면(datetime-local 형식 `2026-12-15T09:00`) 서버에서 `+09:00`을 붙여 해석한다. 시간대가 있으면(`...+09:00`) 그대로 쓴다. Vercel 서버의 시간대는 UTC이므로 시간대 없는 값을 서버 기본값으로 해석하면 9시간 어긋난다. | R-CON-6 |
| 제한 시간 | 상수 5분(300초) | R-AT-6 |
| 정답 공개 시각 | `ends_at + 5분` | R-SC-3 |
| 응시 마감 시각 | 응시마다 `started_at + 5분` | R-AT-6, R-AT-7 |
| 걸린 시간 | `floor(submitted_at − started_at 의 초)` | R-SC-2 |

---

## 3. 접근 제한 방식 비교 (결정: 강의 7장 방식)

공고 2.7.1항은 세 방식 가운데 하나를 학생이 정하게 한다. 3.1~3.3은 세 방식의 장단점이고, 결정은 3.5에 적었다.

### 3.1 강의 7장 방식: 서버 코드가 데이터를 선별해 보냄

브라우저는 DB에 직접 접근하지 않고, 모든 읽기와 쓰기를 Next.js 서버 코드(Route Handler 또는 Server Action)가 처리한다. 서버 코드가 로그인한 사용자를 확인하고 보낼 데이터만 골라 브라우저로 보낸다.

**장점**
- 규칙을 TypeScript 한 곳에 모아 쓸 수 있다. 시각 조건이 얽힌 규칙(응시 시작 조건, 지각 판정, 정답 공개 시각)을 쓰기 쉽다.
- 열 단위로 숨기기가 쉽다. 응시자에게 보낼 문항에서 `correct_choice`, 판단 기준, 근거 문장을 빼고 SELECT하면 된다.
- 점수 계산, 섞기, 한 번만 제출 같은 여러 단계 처리를 서버 코드에서 순서대로 할 수 있다.

**단점**
- **Supabase 쪽을 따로 잠그지 않으면 큰 허점이 생긴다.** publishable 키는 공개되므로(공고 4.1-3), 테이블에 RLS가 꺼져 있으면 누구나 Supabase API로 모든 테이블을 읽고 고칠 수 있다. 이 방식에서도 테이블마다 RLS를 켜고 정책을 두지 않거나, publishable 키 역할(anon, authenticated)의 테이블 권한을 회수해야 한다.
- 서버 코드가 secret 키로 DB에 접근하면 RLS를 거치지 않는다. 서버 코드의 경로 하나라도 로그인·소유자 확인을 빠뜨리면 그대로 허점이 된다.
- 막는 곳이 여러 서버 경로에 흩어지므로, 경로마다 빠짐없이 확인했는지 시험해야 한다.

### 3.2 강의 8장 방식: Supabase 로그인과 RLS

브라우저가 publishable 키와 로그인 토큰으로 Supabase에 직접 요청하고, 테이블마다 둔 RLS 정책이 허용 여부를 정한다.

**장점**
- 앱 코드에 실수가 있어도 DB가 마지막으로 막는다. publishable 키로 직접 요청을 보내도 같은 정책이 적용된다.
- 정책이 DB에 있으므로 Supabase MCP로 테이블과 정책을 그대로 확인할 수 있다(공고 3.3-4).

**단점**
- RLS는 **행 단위**로만 거른다. 응시자에게 `qz_questions`의 행은 보여 주되 `correct_choice`·근거 열은 숨겨야 하는데, 이것은 RLS 정책만으로는 할 수 없다. 열 권한(GRANT), 뷰, `security definer` 함수 가운데 하나를 더 써야 한다.
- UPDATE 정책은 행만 고르고 열은 고르지 못한다. 자기 응시 행을 고칠 수 있게 하면 `score`, `started_at`, `submitted_at`까지 고칠 수 있게 된다. 열 권한이나 트리거로 따로 막아야 한다.
- 응시 시작 조건(시각, 승인 문항 수 5~20, 출제자 본인 아님), 지각 판정, 점수 계산처럼 여러 테이블과 시각이 얽힌 규칙은 정책 식으로 쓰기 어렵다. DB 함수(RPC)나 트리거가 필요하다.
- 정책이 조금만 틀려도 허점이 되고, 틀린 것을 SQL로 시험해야 찾을 수 있다.

### 3.3 둘을 함께 쓰는 방식

예: 테이블의 RLS는 켜 두되 기본적으로 막고, 읽기·쓰기는 서버 코드가 처리한다. 서버 코드는 secret 키 대신 사용자 로그인 토큰으로 DB에 접근해 RLS도 함께 적용되게 한다.

**장점**
- 서버 코드와 DB가 겹으로 막는다. 한쪽에 실수가 있어도 다른 쪽이 막을 수 있다.
- 열 숨기기와 복잡한 규칙은 서버 코드가 맡고, "남의 행 읽기·고치기"는 RLS가 맡는 식으로 나눌 수 있다.

**단점**
- 같은 규칙을 두 곳에서 관리해야 해 작업량이 가장 많다.
- 서버 코드가 secret 키를 쓰면 RLS가 적용되지 않으므로, "함께 쓴다"고 해도 실제로는 한쪽만 막는 상태가 될 수 있다. 어느 경로가 어느 키를 쓰는지 정해 두어야 한다.
- 두 곳의 규칙이 어긋나면, 화면에서는 되는데 DB가 막는 식의 오류를 찾기 어렵다.

### 3.4 어느 방식이든 필요한 것
- 모든 `qz_` 테이블에 RLS를 켠다. 켜지 않으면 publishable 키로 직접 읽고 쓸 수 있다.
- 오픈라우터 키와 secret 키는 `NEXT_PUBLIC_`이 붙지 않은 서버 환경 변수에만 둔다(R-TECH-3).
- 2절의 시각 규칙과 7절의 규칙별 검사는 브라우저가 아니라 서버나 DB에서 한다(R-BLK-2).

### 3.5 결정
- **강의 7장 방식**을 쓴다. 모든 `qz_` 테이블의 읽기·쓰기는 Next.js 서버 코드가 처리하고, 서버 코드가 로그인한 사용자를 확인해 보낼 데이터만 골라 브라우저로 보낸다.
- **모든 `qz_` 테이블에 RLS를 켠다.** publishable 키로 테이블에 직접 보내는 요청을 막기 위해서다(3.1 단점 첫째).
- 7절의 규칙별 검사는 서버 코드에서 한다. 서버 코드의 경로마다 로그인·소유자 확인을 빠뜨리지 않았는지 시험한다(3.1 단점 둘째·셋째).

---

## 4. 화면과 경로

| 경로 | 화면 | 볼 수 있는 사람 | 표지 | 근거 |
|---|---|---|---|---|
| `/` | 첫 화면: 대회 목록(시작 전·진행 중·끝남 모두, 개수 제한 없음), 로그인 상태, 대회 개최 링크(출제자) | 모두 | contest-link, contest-new, logout | 4절, R-ROLE-3 |
| `/login` | 이메일·비밀번호 로그인, 깃허브 로그인 | 로그인하지 않은 사람 | login-email, login-password, login-submit, login-github | R-AUTH-1~2 |
| `/role` | 역할 선택 화면: 첫 로그인 뒤 출제자 또는 응시자를 고른다. 이미 역할이 있는 계정은 이 화면을 건너뛴다 | 역할이 없는 로그인 사용자 | — | R-ROLE-5 |
| `/contests/new` | 대회 개최 양식 | 출제자 | contest-title, contest-starts, contest-ends, contest-save | R-CON-1~4 |
| `/contests/[id]` | 대회 화면: 이름, 시작·종료 시각. 아래 역할별 영역 | 모두 | leaderboard-link, my-answers-link, start-attempt | R-CON-2, 4절 |
| ㄴ 출제자 영역(자기 대회) | 자료 칸과 저장, AI 초안 단추, 문항 넣기 양식, 초안 카드 목록과 승인 단추, 「응시 목록」 링크 | 그 대회의 출제자 | source-text, source-save, ai-draft, question-*, question-approve, result | 3.2, 3.3 |
| ㄴ 응시자 영역 | 응시 시작 단추 또는 이어 풀기 단추 | 응시자 | start-attempt(새 응시에만) | R-AT-1~4 |
| `/contests/[id]/attempt` | 응시 화면: 섞은 문항 전체를 1개 화면에, 화면 이탈 횟수 안내, 제출 단추 | 그 응시의 응시자 | attempt-question, answer-choice, submit-answers, result | 3.4, 3.5 |
| `/contests/[id]/my-answers` | 내 답안과 점수 | 그 응시의 응시자 | my-answers, my-score, my-answer-row, my-choice, correct-choice | 3.6 |
| `/contests/[id]/leaderboard` | 순위표 | 모두(외부인 포함) | leaderboard-row, rank, name, score, elapsed | 3.7 |
| `/contests/[id]/attempts` | 응시 목록(응시마다 화면 이탈 횟수) | 그 대회의 출제자 | leave-count | R-LV-3 |
| 모든 화면 아래 | 커밋 번호 앞 7자리와 제출자 | 모두 | build-sha, submitter | 4절 |

- 대회 화면에 내 답안과 순위표를 직접 두지 않으므로 my-answers-link와 leaderboard-link를 둔다(PRD 4절).
- 응시 목록을 링크로 따로 두므로 링크 글자는 「응시 목록」으로 한다(PRD 4절).
- 금지된 동작의 단추는 숨기거나 누를 수 없게 하거나 result에 「막힘」을 보인다. 어느 경우에도 서버·DB 검사는 따로 한다(R-BLK-1, R-BLK-2).

### 4.1 초안 카드 (R-Q-7, R-Q-8)
- 초안 1개 = 카드 1개. 카드 안에 본문을 **글자**로 보이고, 선택지, 정답, 판단 기준, 근거 문장, 근거의 출처, 승인 단추(question-approve)를 둔다.
- 카드 안에 다른 초안의 본문을 두지 않는다.
- 승인한 문항 카드에는 question-approve를 두지 않는다.
- 문항 넣기 양식(question-body 등)은 카드 목록과 떨어진 곳에 1개 둔다.

### 4.2 응시 화면 (R-AT-10~12, R-LV-4)
- 문항 전체를 attempt-question으로 감싸 보이는 순서대로 둔다. 각 attempt-question 안에 answer-choice 4개를 둔다.
- 화면 위쪽에 「응시 화면을 N번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」를 보인다.
- 제한 시간이 지나도 문항과 선택지를 없애지 않고 제출 단추를 둔다(R-AT-8).

---

## 5. DB 설계

PRD 6절의 최소 구조에 열과 테이블을 더한 제안이다. **굵게** 쓴 것이 더한 것이다. 2.7.3항의 이름은 바꾸지 않았다.

### 5.1 테이블

#### qz_profiles
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| user_id | uuid | PK, `auth.users(id)` 참조 | |
| display_name | text | NOT NULL | 순위표 이름 |
| role | text | NOT NULL, `role IN ('setter','player')` | 한 번 정하면 바꾸지 않음(5.3) |

#### qz_contests
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| id | uuid | PK | |
| setter_id | uuid | NOT NULL, `qz_profiles(user_id)` 참조 | 개최한 출제자 |
| title | text | NOT NULL | |
| starts_at | timestamptz | NOT NULL | |
| ends_at | timestamptz | NOT NULL, `ends_at - starts_at BETWEEN 6분 AND 24시간` | R-CON-4 |

#### **qz_contest_sources** (더함: 대회의 자료)
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| **contest_id** | uuid | PK, `qz_contests(id)` 참조 | 대회마다 1행 |
| **source_text** | text | NOT NULL | 출제자가 붙여 넣은 자료 |

- 따로 테이블로 둔 까닭: `qz_contests`는 외부인도 읽어야 하지만(대회 목록·대회 화면), 자료에는 근거 문장, 곧 정답의 실마리가 들어 있다. 같은 테이블에 두면 행 단위로 거르는 RLS로는 자료 열만 숨길 수 없다. 테이블을 나누면 "그 대회의 출제자만 읽기"를 행 단위로 정할 수 있다.

#### qz_questions
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| id | uuid | PK | |
| contest_id | uuid | NOT NULL, `qz_contests(id)` 참조 | |
| body | text | NOT NULL | |
| choices | text[] | NOT NULL, 길이 4 | 섞기 전 순서 |
| correct_choice | smallint | NOT NULL, 1~4 | 섞기 전 순서의 번호 |
| approved | boolean | NOT NULL, 기본값 false | 모든 문항은 초안으로 시작(R-Q-2) |
| **criterion** | text | NULL 허용 | 판단 기준. 최상급 표현이 있으면 승인 때 필수(R-Q-5a) |
| **evidence** | text | NULL 허용 | 근거 문장. 승인 때 필수, 자료에 그대로 있어야 함(R-Q-5b) |
| **evidence_source** | text | NULL 허용 | 근거의 출처. 승인 때 필수(R-Q-5c) |

- 판단 기준·근거 문장·근거의 출처는 문항마다 1개이므로 같은 테이블의 열로 둔다.
- 초안 단계에서는 비어 있을 수 있으므로 NULL을 허용하고, **승인할 때** 검사한다(7.2).
- 응시자에게는 `body`, `choices`만 보내고 `correct_choice`, `criterion`, `evidence`, `evidence_source`는 보내지 않는다. 서버가 보낼 열만 골라 SELECT해 보낸다(3.5).

#### qz_attempts
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| id | uuid | PK | |
| contest_id | uuid | NOT NULL, `qz_contests(id)` 참조 | |
| player_id | uuid | NOT NULL, `qz_profiles(user_id)` 참조 | |
| started_at | timestamptz | NOT NULL, 서버 시각 | |
| submitted_at | timestamptz | NULL 허용 | NULL = 미제출 |
| score | integer | NULL 허용 | 서버가 제출 때 계산 |
| **is_late** | boolean | NOT NULL, 기본값 false | 지각 제출 기록(R-AT-7) |
| **leave_count** | integer | NOT NULL, 기본값 0, 0 이상 | 화면 이탈 횟수(R-LV-1) |
| **question_order** | uuid[] | NOT NULL | 이 응시에 보일 문항 순서(R-AT-10) |
| **choice_orders** | jsonb | NOT NULL | 문항별 선택지 순서. 예: `{"문항id": [3,1,4,2]}` |
| | | **UNIQUE (contest_id, player_id)** | 한 대회에 한 번만 응시(R-AT-3) |

- 섞은 순서를 응시 행에 저장하는 까닭: 새로 고치거나 다시 들어와도 같은 응시를 같은 순서로 이어 풀게 하기 위해서다(R-AT-4).
- 응시를 시작할 때 승인된 문항으로 순서를 정해 저장한다. 시작 시각이 지나면 문항이 바뀌지 않으므로(R-CON-5) 저장한 순서가 어긋나지 않는다.

#### qz_responses
| 열 | 형 | 제약 | 비고 |
|---|---|---|---|
| attempt_id | uuid | `qz_attempts(id)` 참조 | |
| question_id | uuid | `qz_questions(id)` 참조 | |
| choice | smallint | NOT NULL, 1~4 | **섞기 전 순서의 번호**로 저장 |
| | | **PK (attempt_id, question_id)** | 문항마다 답 1개 |

- 화면에서 고른 선택지(섞은 뒤 위치)를 서버가 `choice_orders`로 섞기 전 번호로 바꾸어 저장한다.
- 답을 고르지 않은 문항은 행을 두지 않는다(오답으로 셈).

### 5.2 관계

```
auth.users 1 ── 1 qz_profiles
qz_profiles(setter) 1 ── N qz_contests
qz_contests 1 ── 0..1 qz_contest_sources
qz_contests 1 ── N qz_questions
qz_contests 1 ── N qz_attempts N ── 1 qz_profiles(player)
qz_attempts 1 ── N qz_responses N ── 1 qz_questions
```

### 5.3 DB에서 거는 제약 (어느 방식이든 같음)
| 제약 | 막는 것 | 근거 |
|---|---|---|
| `role IN ('setter','player')` | 엉뚱한 역할 | R-ROLE-6 |
| 대회 길이 CHECK(6분~24시간) | 잘못된 대회 길이 | R-CON-4 |
| `choices` 길이 4, `correct_choice` 1~4, `choice` 1~4 | 4지선다 위반 | R-Q-1 |
| UNIQUE(contest_id, player_id) | 두 번째 응시 | R-AT-3 |
| PK(attempt_id, question_id) | 한 문항에 답 여러 개 | R-AT-5 |
| `leave_count >= 0` | 음수 횟수 | R-LV-1 |

- 역할 변경 금지, 점수 변경 금지, 제출 뒤 답안 변경 금지, 시작 뒤 대회·문항 변경 금지는 CHECK만으로는 막을 수 없다. 서버 코드에서 막고, publishable 키로 직접 고치는 요청은 RLS가 막는다(3.5).

---

## 6. 처리 흐름

### 6.1 로그인과 역할 (R-AUTH-*, R-ROLE-*)
1. 깃허브 로그인: Supabase Auth의 GitHub 공급자를 쓴다. 인증 뒤 돌아올 주소는 Vercel 배포 주소로 정한다.
2. 이메일·비밀번호 로그인: Supabase Auth의 이메일 로그인을 쓴다. 채점용 계정은 가입 확인 메일 없이 로그인되어야 한다(R-AUTH-4).
3. 역할: 첫 로그인 뒤 역할 선택 화면(`/role`)에서 고른다. 로그인한 사용자에게 `qz_profiles.role`이 없으면 이 화면으로 보내고, 이미 있으면 이 화면을 건너뛴다. `qz_profiles.role`에는 한 번만 쓰고, 그 뒤에는 고치는 요청을 막는다.
   - 표시 이름: `/role`에서 역할을 저장할 때 서버가 `display_name`을 깃허브 사용자 이름(`user_metadata.user_name`)으로 정한다. 비어 있거나 가져올 수 없으면 이메일은 쓰지 않고 「사용자-」에 user id 앞 4글자를 붙인다. 입력 칸은 두지 않는다.

### 6.2 대회 개최 (R-CON-*)
1. 출제자가 이름, 시작 시각, 종료 시각을 넣고 저장한다.
2. 서버가 확인한다: 요청자 역할이 setter인지, 시작 시각이 지금 이후인지, 길이가 6분~24시간인지. 시각은 2절 규칙으로 해석한다.
3. `qz_contests`에 `setter_id = 요청자`로 저장한다.

### 6.3 자료와 문항 (R-Q-*)
1. 자료: source-text를 source-save로 저장한다 → `qz_contest_sources`.
2. 문항: 양식을 채워 question-save → `qz_questions`에 `approved = false`로 저장한다.
3. 위 두 가지 모두 서버가 확인한다: 요청자가 그 대회의 출제자인지, 지금이 시작 시각 전인지.

### 6.4 AI 초안 (R-AI-*)
1. ai-draft를 누르면 source-text 칸에 있는 글을 요청과 함께 서버로 보낸다. 서버는 그 글로 오픈라우터에 초안을 요청하고, 그 글을 DB(`qz_contest_sources`)에도 저장한다. 저장은 6.3의 3번과 같은 확인을 거친다.
2. AI 응답에서 본문, 선택지 4개, 정답 번호, 판단 기준, 근거 문장, 근거의 출처를 꺼내 `approved = false` 초안으로 저장한다.
3. 모델은 환경 변수에 둔 목록의 순서대로(1차 → 2차 → 3차) 시도한다. 한 모델이 실패(네트워크 오류, 오류 응답, 응답 형식이 맞지 않음, 시간 초과)하면 다음 모델로 넘어가고, 3차까지 모두 실패하면 result에 「실패」로 시작하는 글과 손으로 넣는 칸 안내를 보인다. 모델 이름은 코드 만들 때 확인한다.
4. AI 초안도 손으로 넣은 초안과 같은 승인 검사를 거친다(7.2).
5. 오픈라우터 키는 서버 환경 변수에서만 읽는다.

### 6.5 승인 (R-Q-5, R-Q-8)
1. question-approve를 누르면 서버가 7.2의 검사를 한다.
2. 통과하면 `approved = true`. 통과하지 못하면 result에 「막힘」으로 시작하는 글을 보인다.

### 6.6 응시 시작 (R-AT-1~4)
1. start-attempt를 누르면 서버가 확인한다.
   - 요청자 역할이 player인지
   - 요청자가 그 대회의 출제자가 아닌지(R-ROLE-7)
   - `starts_at ≤ 지금 < ends_at`인지
   - 승인된 문항 수가 5~20인지
   - 이 대회에 이미 응시 행이 없는지
2. 통과하면 승인된 문항으로 문항 순서와 선택지 순서를 섞어 `qz_attempts`에 저장하고, `started_at`은 서버 시각으로 정한다.
3. 이미 응시 행이 있으면 새로 만들지 않는다. 미제출이면 같은 응시 화면으로 보낸다(이어 풀기, start-attempt 표지 없음).

### 6.7 응시 화면과 이탈 기록 (R-AT-8~12, R-LV-*)
1. 서버가 저장된 순서대로 문항 본문과 선택지만 보낸다. 정답과 근거는 보내지 않는다.
2. 브라우저는 응시 화면에서 다른 탭이나 창으로 옮겨 가는 것을 감지하면 서버에 「이탈 1회」를 알린다. 서버는 그 응시가 요청자의 것이고 미제출일 때만 `leave_count`를 1 늘린다. 값을 직접 정하는 요청은 받지 않는다.
3. 응시 화면에 현재 `leave_count`를 보인다.

### 6.8 제출 (R-AT-5~9, R-SC-1)
1. submit-answers를 누르면 서버가 확인한다: 응시가 요청자의 것인지, `submitted_at`이 비어 있는지.
2. `submitted_at = 서버 시각`.
3. `submitted_at > started_at + 5분`이면 `is_late = true`, `score = 0`, result는 「지각」으로 시작한다.
4. 아니면 섞기 전 번호로 바꾼 답과 `correct_choice`를 비교해 `score`를 계산하고, result는 「제출」로 시작한다.
5. 「`submitted_at`이 비어 있을 때만 쓰기」를 한 번의 갱신으로 처리해, 두 번 눌러도 한 번만 접수되게 한다.

### 6.9 내 답안 (R-SC-4~7)
1. 자기 응시의 `my-score`는 제출 직후 보인다.
2. 정답 공개 시각 전: my-answer-row에 문항과 내가 고른 선택지만 보이고, 정답이나 맞고 틀림에 관한 글은 보내지 않는다.
3. 정답 공개 시각 뒤: correct-choice를 함께 보인다.
4. 이 판단은 서버가 하고, 공개 전에는 정답 자체를 브라우저로 보내지 않는다.

### 6.10 순위표 (R-LB-*)
1. 대상: `submitted_at IS NOT NULL AND is_late = false`인 응시.
2. 정렬: `score` 내림차순, 같으면 걸린 시간(초, 소수점 버림) 오름차순.
3. 순위: SQL의 `RANK()`를 쓰면 같은 점수·같은 시간은 같은 순위가 되고 다음 순위를 건너뛴다(1, 1, 3).
4. 보내는 열: 순위, display_name, 점수, 걸린 시간만. 이메일과 user_id는 보내지 않는다.
5. 로그인하지 않아도 볼 수 있다.

### 6.11 응시 목록 (R-LV-3)
- 그 대회의 출제자에게만, 응시마다 display_name과 leave-count를 보인다.

---

## 7. 규칙별 검사 위치

### 7.1 누가 무엇을 할 수 있는가

| 동작 | 외부인 | 응시자 | 출제자(자기 대회) | 출제자(남의 대회) | 근거 |
|---|---|---|---|---|---|
| 대회 목록·대회 화면 보기 | O | O | O | O | R-ROLE-3 |
| 순위표 보기 | O | O | O | O | R-LB-5 |
| 대회 개최 | X | X | O | — | R-CON-1 |
| 자료·문항 넣기, 고치기, 승인(시작 전) | X | X | O | X | R-Q-1, R-CON-5 |
| 위 동작(시작 뒤) | X | X | X | X | R-CON-5 |
| 자료, 정답, 근거 보기(정답 공개 전) | X | X | O | X | R-SC-3 |
| 응시 시작 | X | 조건부 | X | 조건부* | R-AT-1~3, R-ROLE-7 |
| 자기 답안 보기 | — | 자기 것만 | — | — | R-SC-7 |
| 남의 답안 보기 | X | X | — | — | R-SC-7 |
| 응시 목록과 leave-count 보기 | X | X | O | X | R-LV-3 |
| 점수·역할 고치기 | X | X | X | X | R-SC-8 |

\* 역할이 setter이면 응시 시작 조건에서 막힌다(6.6).

### 7.2 승인 검사 (R-Q-5)
승인 요청 때 서버(또는 DB 함수)가 차례로 확인한다. 하나라도 어기면 승인하지 않고 「막힘」을 보인다.
1. 요청자가 그 대회의 출제자이고, 지금이 시작 시각 전이다.
2. 본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」 가운데 하나가 있으면 `criterion`이 비어 있지 않다.
3. `evidence`가 비어 있지 않고, 그 대회의 `source_text` 안에 **그대로** 들어 있다.
4. `evidence_source`가 비어 있지 않다.
5. `choices` 4개가 서로 다르다. 각 선택지의 앞뒤 공백을 지운 뒤 비교한다.

### 7.3 막아야 할 요청 점검표 (시험 계획에서 쓸 목록)
아래는 PRD의 규칙을 어기는 요청을 정리한 것이다. 화면이 아니라 서버·DB에 직접 보내는 요청으로도 시험해야 한다(R-BLK-2).

| 요청 | 어기는 규칙 |
|---|---|
| 외부인·응시자가 정답 공개 전에 `correct_choice`를 읽음 | R-SC-3 |
| 응시자가 자료(`source_text`)나 근거 문장을 읽음 | R-SC-3 |
| 응시자가 남의 답안을 읽음 | R-SC-7 |
| 출제자가 남의 대회에 문항을 넣거나 승인함 | R-Q-1 |
| 출제자가 시작 뒤 문항·시각을 고치거나 승인함 | R-CON-5 |
| 조건을 어긴 초안을 승인 요청으로 직접 승인함 | R-Q-5 |
| 응시자가 시작 전·종료 뒤에 응시를 시작함 | R-AT-1 |
| 승인 문항이 4개 이하 또는 21개 이상일 때 응시를 시작함 | R-AT-2 |
| 같은 대회에 두 번째 응시를 만듦 | R-AT-3 |
| 출제자가 자기 대회에 응시함 | R-ROLE-7 |
| 제출한 뒤 답안을 다시 보냄 | R-AT-5 |
| 응시자가 다른 대회의 문항에 대한 답을 qz_responses에 저장함 | R-Q-2, R-SC-1 |
| `score`, `started_at`, `submitted_at`, `is_late`를 직접 고침 | R-SC-8, R-AT-6 |
| `leave_count`를 줄이거나 남의 응시 것을 고침 | R-LV-1 |
| 자기 역할을 바꿈 | R-ROLE-4 |
| 순위표에서 이메일을 얻음 | R-LB-2 |
| 브라우저 코드나 응답에서 secret 키·오픈라우터 키를 얻음 | R-TECH-3 |

---

## 8. 결정 내용

| 항목 | 결정 | 반영한 곳 | 근거 |
|---|---|---|---|
| 접근 제한 방식 | 강의 7장 방식. 모든 `qz_` 테이블에 RLS를 켜서 publishable 키로 직접 접근하는 것을 막는다 | 1절, 3.5, 5.3 | 공고 2.7.1 |
| 역할 결정 방법 | 첫 로그인 뒤 화면에서 선택. 이미 역할이 있는 계정은 이 화면을 건너뛴다 | 4절 `/role`, 6.1 | R-ROLE-5 |
| 자료 저장 시점 | source-save 단추를 따로 둔다 | 4절, 6.3 | R-Q-4 |
| 응시자에게 숨길 열을 숨기는 방법 | 서버가 고른 열만 보낸다 | 5.1 qz_questions | R-SC-3 |
| 「선택지가 서로 다름」의 비교 기준 | 앞뒤 공백을 지우고 비교한다 | 7.2 | R-Q-5d |
| 오픈라우터에서 쓸 모델 | 1차, 2차, 3차 순서로 시도하는 목록을 환경 변수로 둔다. 모델 이름은 코드 만들 때 확인 | 6.4, 9절 | R-AI-1, R-AI-2 |

---

## 9. 환경 변수

| 이름 | 쓰는 곳 | 브라우저 공개 | 근거 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 브라우저·서버 | 공개 가능 | 공고 4.1-3 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저·서버 | 공개 가능 | 공고 4.1-3 |
| `SUPABASE_SECRET_KEY` | 서버(RLS를 켠 `qz_` 테이블에 서버 코드가 접근할 때) | **불가** | R-TECH-3 |
| `OPENROUTER_API_KEY` | 서버 | **불가** | R-TECH-3 |
| `OPENROUTER_MODELS` | 서버. 1차, 2차, 3차 모델을 순서대로 쉼표로 나열. 모델 이름은 코드 만들 때 확인 | **불가** | R-AI-1, R-AI-2 |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | build-sha 표시 | 공개 | 공고 2.6.9 |

- `.env*` 파일은 `.gitignore`에 넣어 커밋하지 않는다(R-TECH-4).
- `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`는 Vercel이 배포 때 넣는 값이다. 배포한 화면에 실제로 7자리가 보이는지 확인한다.
