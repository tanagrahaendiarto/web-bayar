-- 0009 — Row Level Security: default-deny.
--
-- Setiap tabel public mengaktifkan RLS. Tanpa policy, tidak ada yang bisa
-- membaca apa pun. Jadi satu-satunya cara akses pelanggan adalah lewat RPC
-- definer (get_order / submit_payment_proof / place_order).
--
-- Tidak ada policy untuk `anon` pada orders / order_items / payment_proofs:
-- pelanggan TIDAK bisa menyusun query ke tabel order sama sekali, bahkan
-- dengan token yang benar. Token hanya dipakai di dalam RPC.

alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.orders                enable row level security;
alter table public.order_items           enable row level security;
alter table public.payment_proofs        enable row level security;
alter table public.admin_users           enable row level security;
alter table public.order_number_counters enable row level security;

-- ── Katalog: boleh dibaca siapa saja ──────────────────────────────────────
create policy categories_public_read on public.categories
  for select to anon, authenticated
  using (true);

-- Dua policy, tapi untuk ROLE yang berbeda — bukan dua policy untuk role
-- yang sama (itulah yang memicu peringatan `multiple_permissive_policies`).
-- Anon sengaja TIDAK memanggil is_admin(): helper itu hanya untuk
-- authenticated,否则 evaluasi RLS anon gagal dengan "permission denied".
create policy products_public_read on public.products
  for select to anon
  using (is_active);

create policy products_authenticated_read on public.products
  for select to authenticated
  using (is_active or (select private.is_admin()));

-- ── Data pesanan: hanya admin ─────────────────────────────────────────────
-- Dibungkus `select` supaya Postgres mengevaluasi is_admin() sekali untuk
-- seluruh query, bukan sekali per baris.
create policy orders_admin_read on public.orders
  for select to authenticated
  using ((select private.is_admin()));

create policy order_items_admin_read on public.order_items
  for select to authenticated
  using ((select private.is_admin()));

create policy payment_proofs_admin_read on public.payment_proofs
  for select to authenticated
  using ((select private.is_admin()));

-- Admin hanya perlu tahu dirinya sendiri admin; daftar lengkap admin tidak
-- dibutuhkan UI mana pun.
create policy admin_users_self_read on public.admin_users
  for select to authenticated
  using (user_id = (select auth.uid()));

-- order_number_counters: TIDAK ADA policy sama sekali, dan tidak ada grant
-- (lihat 0010). Hanya helper definer next_order_number() yang menyentuhnya.

-- ── Sengaja TIDAK dibuat ──────────────────────────────────────────────────
-- policy INSERT/UPDATE/DELETE untuk `anon` pada tabel mana pun; pelanggan
-- hanya menulis lewat RPC definer.
--
-- policy UPDATE untuk admin pada `orders`: kalau admin (atau kode apa pun
-- yang memegang sesi admin) bisa menjalankan UPDATE bebas, semua aturan
-- transisi di 0005–0007 bisa dilewati dari Data API. Transisi status HANYA
-- lewat RPC, yang memegang aturannya.
