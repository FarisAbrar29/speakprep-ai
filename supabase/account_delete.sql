-- Self-service Account Deletion RPC (dipanggil dari halaman /settings)
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> New Query.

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
