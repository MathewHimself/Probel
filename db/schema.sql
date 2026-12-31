create table if not exists users (
  id uuid primary key,
  ready boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
-- owner is null: общая подборка. Иначе вакансию видит только тот, кто её добавил.
create table if not exists vacancies (
  id bigint generated always as identity primary key,
  owner uuid references users(id) on delete cascade,
  title text not null,
  company text not null default '',
  body text not null,
  hash text not null,
  other text[] not null default '{}',
  method text not null check (method in ('llm','keywords','seed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
alter table vacancies add column if not exists source_url text;
create unique index if not exists vacancies_shared_hash on vacancies (hash) where owner is null;
create unique index if not exists vacancies_owner_hash on vacancies (owner, hash) where owner is not null;
create table if not exists vacancy_skills (
  vacancy_id bigint not null references vacancies(id) on delete cascade,
  skill_id text not null,
  quote text not null,
  primary key (vacancy_id, skill_id)
);
create table if not exists user_skills (
  user_id uuid not null references users(id) on delete cascade,
  skill_id text not null,
  source text not null check (source in ('portfolio','review')),
  evidence text not null default '',
  closed_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);
-- Таблица работ служит и очередью: воркер берёт строки со статусом queued.
create table if not exists submissions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  skill_id text not null,
  version int not null,
  note text not null,
  status text not null check (status in ('queued','processing','done','manual','failed')),
  attempts int not null default 0,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, skill_id, version)
);
create index if not exists submissions_queue on submissions (run_after) where status in ('queued','processing');
create table if not exists submission_images (
  id bigint generated always as identity primary key,
  submission_id uuid not null references submissions(id) on delete cascade,
  position int not null,
  bytes bytea not null
);
create index if not exists submission_images_parent on submission_images (submission_id);
create table if not exists criteria_results (
  submission_id uuid not null references submissions(id) on delete cascade,
  criterion_id text not null,
  met boolean not null,
  screenshot int,
  comment text not null default '',
  by_ai boolean not null,
  primary key (submission_id, criterion_id)
);
create table if not exists llm_calls (
  id bigint generated always as identity primary key,
  user_id uuid references users(id) on delete set null,
  kind text not null,
  ok boolean not null,
  ms int not null,
  created_at timestamptz not null default now()
);
create index if not exists llm_calls_day on llm_calls (created_at);
