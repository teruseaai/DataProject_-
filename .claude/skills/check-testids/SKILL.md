---
name: check-testids
description: 앱 화면마다 PRD 5절의 data-testid 표지가 빠지거나 철자가 틀리지 않았는지 점검하는 절차. 화면을 만들거나 고친 뒤, 그리고 제출 전에 쓴다.
---

# data-testid 표지 점검

채점 프로그램은 data-testid로 화면 요소를 찾는다. 이름이 하나 틀리면 그 뒤 시험이 모두 실패한다(공고 3.2-5). 이 절차는 표지가 있는지만 본다. 통과해도 채점 통과를 뜻하지 않는다.

## 1. 기준 목록

PRD 5절의 표지 전체:

```
login-email login-password login-submit login-github logout
contest-title contest-starts contest-ends contest-save contest-new
question-body question-choice-1 question-choice-2 question-choice-3 question-choice-4
question-correct question-save source-text source-save ai-draft
question-criterion question-evidence question-evidence-source question-approve
contest-link start-attempt attempt-question answer-choice leave-count submit-answers result
my-answers my-score my-answer-row my-choice correct-choice my-answers-link
leaderboard-row rank name score elapsed leaderboard-link
build-sha submitter
```

## 2. 화면별로 있어야 할 표지 (DESIGN 4절)

| 화면 | 누구로 보나 | 있어야 할 표지 |
|---|---|---|
| `/` (로그인 전) | 외부인 | contest-link(대회가 있을 때), build-sha, submitter |
| `/` (출제자) | 출제자 | contest-link, contest-new, logout, build-sha, submitter |
| `/login` | 외부인 | login-email, login-password, login-submit, login-github |
| `/contests/new` | 출제자 | contest-title, contest-starts, contest-ends, contest-save |
| `/contests/[id]` (자기 대회, 시작 전) | 출제자 | source-text, source-save, ai-draft, question-body, question-choice-1~4, question-correct, question-criterion, question-evidence, question-evidence-source, question-save, question-approve(초안이 있을 때), leaderboard-link |
| `/contests/[id]` (진행 중, 응시 전) | 응시자 | start-attempt, leaderboard-link |
| `/contests/[id]` (제출 뒤) | 응시자 | my-answers-link, leaderboard-link, start-attempt 없음 |
| `/contests/[id]/attempt` | 응시자 | attempt-question, answer-choice(각 attempt-question 안에 4개), submit-answers |
| `/contests/[id]/my-answers` | 응시자 | my-answers, my-score, my-answer-row, my-choice, correct-choice(정답 공개 뒤에만) |
| `/contests/[id]/leaderboard` | 외부인 | leaderboard-row, rank, name, score, elapsed(제출이 있을 때) |
| `/contests/[id]/attempts` | 출제자 | leave-count(응시가 있을 때) |

result는 동작 뒤에 나타나므로, 그 동작(제출, 지각 제출, 막힌 동작, AI 초안 실패)을 한 뒤에 본다.

## 3. 점검 방법

화면마다 아래를 한다.

1. 표의 「누구로 보나」에 맞는 계정으로 그 화면을 연다(Playwright MCP 또는 크롬).
2. 화면에서 아래 식을 실행해 data-testid 목록을 얻는다(Playwright MCP라면 페이지에서 실행하는 도구로, 크롬이라면 F12 Console에서).
   ```js
   [...new Set([...document.querySelectorAll('[data-testid]')].map(e => e.getAttribute('data-testid')))].sort().join(' ')
   ```
3. 얻은 목록을 1절 기준 목록, 2절 화면별 목록과 비교한다.
   - 2절에 있는데 빠진 표지
   - 1절에 없는 이름(철자 의심)
4. 응시 화면은 각 attempt-question 안의 answer-choice 개수도 센다.
   ```js
   [...document.querySelectorAll('[data-testid="attempt-question"]')].map(q => q.querySelectorAll('[data-testid="answer-choice"]').length).join(',')
   ```

## 4. 보고

화면마다 아래를 적는다. 실행한 식의 출력은 고치지 않고 그대로 붙인다.

```
화면: /contests/[id]/attempt (응시자1)
커밋 또는 build-sha: abc1234
출력 원문: ...
빠진 표지: 없음 / ...
철자 의심: 없음 / ...
```

열지 못한 화면은 「점검하지 못함」과 그 까닭을 적는다.

공고 2.6.11항의 표지 점검 코드로도 한 번 더 확인할 수 있다.
