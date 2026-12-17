-- महा-TET अभ्यासिका — Supabase Postgres Schema & Row Level Security (RLS)
-- Run this entire script once inside Supabase Dashboard -> SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles table (linked to Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  login_id text unique not null,
  name text not null check (char_length(trim(name)) between 2 and 80),
  mobile text not null check (mobile ~ '^[0-9]{10}$'),
  level text not null check (level in ('primary', 'secondary')),
  stream text not null default 'none' check (stream in ('none', 'science_math', 'social_science')),
  plan text not null default 'free' check (plan in ('free', 'paid')),
  role text not null default 'student' check (role in ('student', 'admin')),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  device_code text,
  plan_expires_at bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Custom Admin Questions (supplementing static JSON banks)
create table if not exists public.questions (
  id text primary key,
  level text not null check (level in ('primary', 'secondary', 'both')),
  subject_id text not null,
  chapter_no integer not null check (chapter_no >= 1 and chapter_no <= 50),
  chapter_title text not null,
  question_text text not null,
  options jsonb not null,
  correct_index smallint not null check (correct_index between 0 and 3),
  explanation text not null default '',
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  is_free_sample boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Student Study Progress per subject
create table if not exists public.study_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id text not null,
  solved_count integer not null default 0,
  correct_count integer not null default 0,
  completed_chapters jsonb not null default '[]'::jsonb,
  last_studied_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, subject_id)
);

-- 4. Mock Test Attempts
create table if not exists public.test_attempts (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_name text not null,
  test_title text not null,
  level text not null check (level in ('primary', 'secondary')),
  subject_id text not null,
  score integer not null,
  total integer not null,
  percentage integer not null,
  duration_seconds integer not null,
  answer_records jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 5. Generated 4-Month Activation Keys audit log (Admin only)
create table if not exists public.activation_keys (
  id text primary key,
  device_code text not null,
  student_name text not null default 'विद्यार्थी',
  mobile text default '',
  activation_key text not null,
  months integer not null default 4,
  fee_inr integer not null default 499,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Helper function for RLS: identifies Admins securely
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((auth.jwt() ->> 'email') = 'tmamkatipl@gmail.com', false)
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    );
$$;

-- Updated-at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists trg_questions_updated_at on public.questions;
create trigger trg_questions_updated_at
before update on public.questions
for each row execute function public.touch_updated_at();

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.study_progress enable row level security;
alter table public.test_attempts enable row level security;
alter table public.activation_keys enable row level security;

-- RLS Policies: profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (
    auth.uid() = id
    and (
      public.is_admin()
      or (role = 'student' and approval_status = 'pending')
    )
  );

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (
    public.is_admin()
    or (
      auth.uid() = id
      and role = 'student'
      and approval_status = (
        select p.approval_status
        from public.profiles p
        where p.id = auth.uid()
      )
    )
  );

-- RLS Policies: questions
drop policy if exists "questions_select_allowed" on public.questions;
create policy "questions_select_allowed"
  on public.questions for select
  using (
    public.is_admin()
    or is_free_sample = true
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.approval_status = 'approved'
        and p.plan = 'paid'
    )
  );

drop policy if exists "questions_admin_write" on public.questions;
create policy "questions_admin_write"
  on public.questions for all
  using (public.is_admin())
  with check (public.is_admin());

-- RLS Policies: study_progress
drop policy if exists "progress_own_all" on public.study_progress;
create policy "progress_own_all"
  on public.study_progress for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

-- RLS Policies: test_attempts
drop policy if exists "attempts_own_all" on public.test_attempts;
create policy "attempts_own_all"
  on public.test_attempts for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id);

-- RLS Policies: activation_keys
drop policy if exists "activation_keys_admin_only" on public.activation_keys;
create policy "activation_keys_admin_only"
  on public.activation_keys for all
  using (public.is_admin())
  with check (public.is_admin());

-- Auto-create student profile row on Supabase Auth signup (safe even if Confirm Email is enabled)
create or replace function public.handle_new_student_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := trim(coalesce(meta ->> 'name', ''));
  v_mobile text := trim(coalesce(meta ->> 'mobile', ''));
  v_login_id text := upper(trim(coalesce(meta ->> 'login_id', '')));
  v_level text := coalesce(meta ->> 'level', 'primary');
  v_stream text := coalesce(meta ->> 'stream', 'none');
  v_plan text := coalesce(meta ->> 'plan', 'free');
begin
  if coalesce(meta ->> 'role', '') = 'student'
     and v_mobile ~ '^[0-9]{10}$'
     and char_length(v_name) between 2 and 80
     and v_login_id ~ '^TET[0-9]{5}$' then
    insert into public.profiles (
      id, login_id, name, mobile, level, stream, plan, role, approval_status, device_code, plan_expires_at
    )
    values (
      new.id,
      v_login_id,
      v_name,
      v_mobile,
      case when v_level in ('primary', 'secondary') then v_level else 'primary' end,
      case when v_stream in ('none', 'science_math', 'social_science') then v_stream else 'none' end,
      case when v_plan in ('free', 'paid') then v_plan else 'free' end,
      'student',
      'pending',
      nullif(meta ->> 'device_code', ''),
      nullif(meta ->> 'plan_expires_at', '')::bigint
    )
    on conflict (id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_student_profile();
