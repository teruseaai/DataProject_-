BEGIN;

-- 1. qz_profiles (DESIGN 5.1)
CREATE TABLE IF NOT EXISTS public.qz_profiles (
  user_id      uuid PRIMARY KEY REFERENCES auth.users (id),
  display_name text NOT NULL,
  role         text NOT NULL,
  CONSTRAINT qz_profiles_role_check
    CHECK (role IN ('setter', 'player'))                                   -- R-ROLE-6
);

-- 2. qz_contests (DESIGN 5.1)
CREATE TABLE IF NOT EXISTS public.qz_contests (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setter_id uuid NOT NULL REFERENCES public.qz_profiles (user_id),
  title     text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  CONSTRAINT qz_contests_length_check
    CHECK (ends_at - starts_at BETWEEN interval '6 minutes' AND interval '24 hours')  -- R-CON-4
);

-- 3. qz_contest_sources (DESIGN 5.1, 더한 테이블: 대회의 자료)
CREATE TABLE IF NOT EXISTS public.qz_contest_sources (
  contest_id  uuid PRIMARY KEY REFERENCES public.qz_contests (id),
  source_text text NOT NULL
);

-- 4. qz_questions (DESIGN 5.1)
CREATE TABLE IF NOT EXISTS public.qz_questions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_id      uuid NOT NULL REFERENCES public.qz_contests (id),
  body            text NOT NULL,
  choices         text[] NOT NULL,
  correct_choice  smallint NOT NULL,
  approved        boolean NOT NULL DEFAULT false,                          -- R-Q-2
  criterion       text,
  evidence        text,
  evidence_source text,
  -- 선택지는 1차원 배열이고 4개 (R-Q-1)
  CONSTRAINT qz_questions_choices_len_check
    CHECK (array_ndims(choices) = 1 AND cardinality(choices) = 4),
  CONSTRAINT qz_questions_correct_choice_check
    CHECK (correct_choice BETWEEN 1 AND 4)                                 -- R-Q-1
);

-- 5. qz_attempts (DESIGN 5.1)
CREATE TABLE IF NOT EXISTS public.qz_attempts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contest_id     uuid NOT NULL REFERENCES public.qz_contests (id),
  player_id      uuid NOT NULL REFERENCES public.qz_profiles (user_id),
  started_at     timestamptz NOT NULL,
  submitted_at   timestamptz,
  score          integer,
  is_late        boolean NOT NULL DEFAULT false,                           -- R-AT-7
  leave_count    integer NOT NULL DEFAULT 0,
  question_order uuid[] NOT NULL,                                          -- R-AT-10
  choice_orders  jsonb NOT NULL,
  CONSTRAINT qz_attempts_leave_count_check
    CHECK (leave_count >= 0),                                              -- R-LV-1
  CONSTRAINT qz_attempts_contest_player_key
    UNIQUE (contest_id, player_id)                                         -- R-AT-3
);

-- 6. qz_responses (DESIGN 5.1)
CREATE TABLE IF NOT EXISTS public.qz_responses (
  attempt_id  uuid REFERENCES public.qz_attempts (id),
  question_id uuid REFERENCES public.qz_questions (id),
  choice      smallint NOT NULL,
  CONSTRAINT qz_responses_choice_check
    CHECK (choice BETWEEN 1 AND 4),                                        -- R-Q-1
  CONSTRAINT qz_responses_pkey
    PRIMARY KEY (attempt_id, question_id)                                  -- R-AT-5
);

-- 7. RLS 켜기 (DESIGN 3.5). 정책은 만들지 않는다.
ALTER TABLE public.qz_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qz_contests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qz_contest_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qz_questions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qz_attempts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qz_responses       ENABLE ROW LEVEL SECURITY;

COMMIT;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.qz_profiles,
  public.qz_contests,
  public.qz_contest_sources,
  public.qz_questions,
  public.qz_attempts,
  public.qz_responses
TO service_role;
-- Revoke default privileges from public roles (anon, authenticated).
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE
  public.qz_profiles, public.qz_contests, public.qz_contest_sources,
  public.qz_questions, public.qz_attempts, public.qz_responses
FROM anon, authenticated;