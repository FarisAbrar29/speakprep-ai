-- Tabel Masukan & Laporan Bug Pengguna (dipanggil dari modal "Beri Masukan / Bug")
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> New Query.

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
