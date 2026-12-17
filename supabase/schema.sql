-- 똑똑아침말 DB 설계 (PRD 9.3 기준)
-- Supabase 대시보드 > SQL Editor 에 이 파일 내용을 통째로 붙여 넣고 Run 하면 됩니다.
-- 여러 번 실행해도 안전하도록 "if not exists" 를 썼습니다.
--
-- 보안: 모든 표에 RLS(행 단위 보안)를 켜고 정책은 만들지 않습니다.
--       → 브라우저용 공개 키(anon/publishable)로는 아무것도 읽거나 쓸 수 없고,
--         서버에만 있는 비밀 키(SUPABASE_SECRET_KEY)로만 접근합니다.

-- 1) 학생
create table if not exists students (
  id                    uuid primary key default gen_random_uuid(),
  number                int  not null unique check (number between 1 and 99),
  nickname              text not null check (char_length(nickname) between 1 and 20),
  pin_hash              text,                       -- null 이면 "새 비밀번호 정하기" 필요
  session_version       int  not null default 1,    -- 비번 초기화 때 +1 → 기존 로그인 무효
  failed_attempts       int  not null default 0,
  locked_until          timestamptz,
  current_grade         int  check (current_grade between 1 and 6),   -- 진단 전에는 null
  current_week          int  not null default 0 check (current_week between 0 and 25),
  diagnosis             jsonb,                      -- {"scores":{"1":5,"2":4,...},"assigned":3,"at":"..."}
  rediagnosis_allowed   boolean not null default false,
  story_seen            boolean not null default false,
  story_replay_allowed  boolean not null default false,
  scenes_seen           jsonb not null default '{}'::jsonb,  -- {"half_g3":true,"thanks_g3":true,...}
  graduated             boolean not null default false,      -- 6학년까지 모두 마침
  created_at            timestamptz not null default now()
);

-- 2) 어휘 (학년별 200개)
create table if not exists vocab (
  grade     int  not null check (grade between 1 and 6),
  no        int  not null check (no between 1 and 200),
  category  text not null,
  word      text not null,
  pos       text not null,     -- 명사·동사·형용사·부사·수사·관용 표현·속담·사자성어
  meaning   text not null,
  example   text not null,
  primary key (grade, no)
);

-- 3) 2단계 문제 (단어 1개당 1문제)
create table if not exists stage2_questions (
  grade         int  not null,
  no            int  not null,
  qtype         text not null,
  question      text not null,
  options       jsonb not null,           -- ["보기1","보기2","보기3","보기4"]
  answer_index  int  not null check (answer_index between 1 and 4),
  hint1         text not null,
  hint2         text not null,
  explanation   text not null,
  updated_at    timestamptz not null default now(),
  primary key (grade, no),
  foreign key (grade, no) references vocab (grade, no) on delete cascade
);

-- 4) 3단계 빈칸 (개발 단계에서 한 번 만들어 저장)
create table if not exists stage3_blanks (
  grade         int  not null,
  no            int  not null,
  blanked       text not null,            -- "봄 햇살이 (    ) 기분이 좋았다."
  answer_form   text not null,            -- "따뜻해서"
  options       jsonb not null,           -- 같은 모양으로 맞춘 보기 4개
  answer_index  int  not null check (answer_index between 1 and 4),
  method        text not null default '', -- 만든 방법 (원형·받침 맞춤 / 자동·하다 / 자동·어미 / 직접)
  reviewed      boolean not null default false,
  primary key (grade, no),
  foreign key (grade, no) references vocab (grade, no) on delete cascade
);

-- 5) 주간 묶음 (학생별 한 주 8단어, 하루 한 단계)
create table if not exists weekly_sets (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references students (id) on delete cascade,
  grade            int  not null,
  week_no          int  not null,          -- 학년 안에서 몇 주차(1~25), 복습 주간은 같은 번호 유지
  word_nos         int[] not null,         -- vocab.no 8개
  next_stage       int  not null default 1 check (next_stage between 1 and 6),  -- 6 = 한 주 끝
  is_review_week   boolean not null default false,
  last_done_date   date,                   -- 하루 한 단계 제한용 (한국 날짜)
  created_at       timestamptz not null default now(),
  completed_at     timestamptz
);
create index if not exists weekly_sets_student_idx on weekly_sets (student_id, created_at desc);

-- 6) 학습 기록 (문제 1개 = 1행)
create table if not exists learning_records (
  id                 bigint generated always as identity primary key,
  student_id         uuid not null references students (id) on delete cascade,
  weekly_set_id      uuid references weekly_sets (id) on delete cascade,
  grade              int  not null,
  no                 int  not null,
  stage              int  not null check (stage in (2, 3, 5)),
  first_try_correct  boolean not null,     -- 힌트 없이 첫 시도에 맞힘
  used_hint          boolean not null default false,
  created_at         timestamptz not null default now()
);
-- 같은 묶음·단계·단어는 첫 기록만 남김 (다시 들어와 풀어도 첫 시도 결과 유지)
create unique index if not exists learning_records_once_idx on learning_records (weekly_set_id, stage, no);
create index if not exists learning_records_student_idx on learning_records (student_id, created_at);
create index if not exists learning_records_word_idx on learning_records (grade, no);

-- 7) 문장 기록 (4단계)
create table if not exists sentence_records (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references students (id) on delete cascade,
  weekly_set_id   uuid references weekly_sets (id) on delete cascade,
  words           jsonb not null,          -- [{"grade":5,"no":12,"word":"..."}, ...] 2개
  attempts        jsonb not null default '[]'::jsonb,  -- [{"text":"...","question":"...","clue":"...","fallback":false}]
  flagged         boolean not null default false,      -- 부적절 표현
  used_fallback   boolean not null default false,      -- 기본 피드백 사용
  created_at      timestamptz not null default now()
);
create unique index if not exists sentence_records_set_idx on sentence_records (weekly_set_id);
create index if not exists sentence_records_student_idx on sentence_records (student_id, created_at);

-- 8) 하루 활동 완료 기록
create table if not exists daily_completions (
  student_id  uuid not null references students (id) on delete cascade,
  day         date not null,               -- 한국 날짜
  stage       int  not null,
  correct     int,
  total       int,
  primary key (student_id, day, stage)
);

-- 9) 금지어
create table if not exists banned_words (
  id    bigint generated always as identity primary key,
  word  text not null unique
);

-- 모든 표에 RLS 켜기 (정책 없음 = 비밀 키 외에는 접근 불가)
alter table students          enable row level security;
alter table vocab             enable row level security;
alter table stage2_questions  enable row level security;
alter table stage3_blanks     enable row level security;
alter table weekly_sets       enable row level security;
alter table learning_records  enable row level security;
alter table sentence_records  enable row level security;
alter table daily_completions enable row level security;
alter table banned_words      enable row level security;
