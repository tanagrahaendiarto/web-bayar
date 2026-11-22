-- 0010 — grant Data API.
--
-- Sejak 2026 tabel & fungsi BARU tidak otomatis terekspos ke Data API:
-- akses harus diberikan eksplisit. Ini bukan hambatan, justru pengaman —
-- `revoke` yang tidak ada policy-nya tetap ditolak RLS, tapi grant yang
-- tidak diminta sama sekali lebih kuat lagi (ditolak sebelum RLS dievaluasi).
--
-- Ringkasnya:
--   anon          → katalog (baca) + 3 RPC pelanggan
--   authenticated → katalog + tabel pesanan (difilter RLS admin) + 4 RPC admin
--   counters      → tidak ada grant; hanya definer yang menyentuhnya

grant usage on schema public to anon, authenticated;

-- Katalog
grant select on public.categories to anon, authenticated;
grant select on public.products   to anon, authenticated;

-- Tabel pesanan: authenticated saja, dan tetap disaring RLS is_admin().
-- anon sengaja tidak diberi grant apa pun atas tabel ini.
grant select on public.orders         to authenticated;
grant select on public.order_items    to authenticated;
grant select on public.payment_proofs to authenticated;
grant select on public.admin_users    to authenticated;

-- Bertahan terhadap grant bawaan (mis. bila dijalankan ulang pada DB yang
-- pernah punya policy longgar) — idempoten dan murah.
revoke all on public.order_number_counters from anon, authenticated;
revoke all on public.orders, public.order_items, public.payment_proofs from anon;

-- ── RPC ───────────────────────────────────────────────────────────────────
grant execute on function public.place_order(uuid, text, text, text, text, text, jsonb)
  to anon, authenticated;
grant execute on function public.get_order(text, text)
  to anon, authenticated;
grant execute on function public.submit_payment_proof(text, text, text, text, integer)
  to anon, authenticated;

grant execute on function public.admin_verify_payment(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_order_status(uuid, text)        to authenticated;
grant execute on function public.admin_cancel_order(uuid, text)            to authenticated;
grant execute on function public.expire_unpaid_orders()                    to authenticated;
