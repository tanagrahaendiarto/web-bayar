-- 0001 — skema bantu `private`.
--
-- pgcrypto dipakai untuk gen_random_bytes() (token akses 32 hex).
-- gen_random_uuid() & sha256() sudah builtin sejak PG13/PG14.
--
-- Skema `private` menampung helper SECURITY DEFINER. Skema ini TIDAK terdaftar
-- di `[api] schemas` pada config.toml, jadi PostgREST tidak pernah membuat
-- endpoint untuknya (/rest/v1/rpc/<helper> -> 404).
--
-- USAGE tetap diberikan ke anon & authenticated: policy RLS (termasuk policy
-- storage) dievaluasi sebagai role pemanggil, sehingga pemanggilan
-- `private.order_token_valid(...)` di dalam policy butuh USAGE. Batas
-- keamanannya ada di GRANT EXECUTE per fungsi (lihat 0004).

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Fungsi trigger bawaan Supabase tidak punya search_path tetap; kunci juga
-- supaya `db advisors` tidak melaporkan SECURITY warning yang bukan dari kita.
do $$
begin
  if exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.update_updated_at_column()')
  ) then
    alter function public.update_updated_at_column() set search_path = '';
  end if;
end $$;
