-- SpeakPrep AI — Supabase Postgres Schema, Explicit Data API Grants & RLS
-- Jalankan SELURUH skrip dari baris 1 sampai akhir di Supabase Dashboard -> SQL Editor -> New Query.

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  study_goal jsonb not null default '{"targetBand":7.5,"examDate":"","dailyTargetSessions":2}'::jsonb,
  placement_result jsonb,
  onboarding_done boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.practice_sessions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null check (skill in ('speaking', 'writing', 'reading', 'listening')),
  date_key text not null,
  overall_band numeric(3,1) not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_practice_sessions_user_created
  on public.practice_sessions (user_id, created_at desc);

create index if not exists idx_practice_sessions_user_skill
  on public.practice_sessions (user_id, skill);

create table if not exists public.vocab_cards (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('vocab', 'pronunciation')),
  term text not null,
  mastered boolean not null default false,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_vocab_cards_user_created
  on public.vocab_cards (user_id, created_at desc);

-- Explicit Data API access: hanya role `authenticated` yang diizinkan mengakses 3 tabel ini
revoke all on public.user_profiles, public.practice_sessions, public.vocab_cards from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_profiles, public.practice_sessions, public.vocab_cards to authenticated;

alter table public.user_profiles enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.vocab_cards enable row level security;

-- Policies for user_profiles
drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select
  to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_profiles_delete_own" on public.user_profiles;
create policy "user_profiles_delete_own"
  on public.user_profiles for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- Policies for practice_sessions
drop policy if exists "practice_sessions_select_own" on public.practice_sessions;
create policy "practice_sessions_select_own"
  on public.practice_sessions for select
  to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "practice_sessions_insert_own" on public.practice_sessions;
create policy "practice_sessions_insert_own"
  on public.practice_sessions for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "practice_sessions_update_own" on public.practice_sessions;
create policy "practice_sessions_update_own"
  on public.practice_sessions for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "practice_sessions_delete_own" on public.practice_sessions;
create policy "practice_sessions_delete_own"
  on public.practice_sessions for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- Policies for vocab_cards
drop policy if exists "vocab_cards_select_own" on public.vocab_cards;
create policy "vocab_cards_select_own"
  on public.vocab_cards for select
  to authenticated
  using ( (select auth.uid()) = user_id );

drop policy if exists "vocab_cards_insert_own" on public.vocab_cards;
create policy "vocab_cards_insert_own"
  on public.vocab_cards for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "vocab_cards_update_own" on public.vocab_cards;
create policy "vocab_cards_update_own"
  on public.vocab_cards for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "vocab_cards_delete_own" on public.vocab_cards;
create policy "vocab_cards_delete_own"
  on public.vocab_cards for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- Private Bucket & Storage RLS untuk Rekaman Audio Speaking (Lintas Perangkat)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'speaking-audio',
  'speaking-audio',
  false,
  15728640,
  array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav']
)
on conflict (id) do nothing;

drop policy if exists "speaking_audio_select_own" on storage.objects;
create policy "speaking_audio_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'speaking-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "speaking_audio_insert_own" on storage.objects;
create policy "speaking_audio_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'speaking-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "speaking_audio_update_own" on storage.objects;
create policy "speaking_audio_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'speaking-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'speaking-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "speaking_audio_delete_own" on storage.objects;
create policy "speaking_audio_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'speaking-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Self-service Account Deletion RPC (dipanggil dari halaman /settings)
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Pengguna belum terautentikasi';
  end if;

  -- Menghapus user dari auth.users otomatis menghapus data di public.user_profiles,
  -- public.practice_sessions, dan public.vocab_cards via ON DELETE CASCADE.
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;

-- Tabel Masukan & Laporan Bug Pengguna (dipanggil dari modal "Beri Masukan / Bug")
create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('bug', 'feature', 'ux', 'other')),
  rating smallint check (rating is null or (rating between 1 and 5)),
  message text not null check (char_length(trim(message)) between 5 and 2000),
  page_path text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_feedback_created
  on public.user_feedback (created_at desc);

create index if not exists idx_user_feedback_user
  on public.user_feedback (user_id, created_at desc);

revoke all on public.user_feedback from anon;
grant select, insert on public.user_feedback to authenticated;

alter table public.user_feedback enable row level security;

drop policy if exists "user_feedback_insert_own" on public.user_feedback;
create policy "user_feedback_insert_own"
  on public.user_feedback for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "user_feedback_select_own" on public.user_feedback;
create policy "user_feedback_select_own"
  on public.user_feedback for select
  to authenticated
  using ( (select auth.uid()) = user_id );
