-- 0003 — index.
--
-- Prinsipnya: index hanya untuk query yang benar-benar ada di aplikasi
-- (katalog aktif, antrean verifikasi admin, pelacakan order, daftar item).
-- Index "untuk nanti" sengaja tidak dibuat.
--
-- TIDAK dibuat: unique index tambahan pada products.slug / orders.order_number
-- / orders.idempotency_key / order_items(order_id, product_id) — constraint
-- UNIQUE di 0002 sudah membuat index B-tree dengan nama & bentuk yang sama.

-- Katalog
create index products_category_idx on public.products (category_id);
create index products_active_created_idx
  on public.products (created_at desc) where is_active;
create index products_featured_idx
  on public.products (created_at desc) where is_active and is_featured;
create index categories_order_idx on public.categories (sort_order, name);

-- Antrean admin
create index orders_payment_queue_idx on public.orders (payment_status, created_at desc);
create index orders_status_idx on public.orders (order_status, created_at desc);
-- Hanya order PENDING yang bisa kedaluwarsa → partial index kecil & tepat.
create index orders_due_idx on public.orders (payment_due_at) where order_status = 'PENDING';

-- Isi order + laporan penjualan per produk
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
-- (order_id, product_id) sudah unik di 0002.

create index payment_proofs_order_idx on public.payment_proofs (order_id, created_at desc);

-- Satu order hanya boleh punya SATU bukti berstatus PENDING. Ini menjaga
-- "tidak ada dua bukti menunggu verifikasi" di level index, bukan hanya di
-- fungsi — jadi bug di RPC pun tidak bisa melanggarnya.
create unique index payment_proofs_one_pending_idx
  on public.payment_proofs (order_id) where status = 'PENDING';
