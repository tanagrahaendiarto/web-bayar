-- 0002 — tabel inti.
--
-- Aturan penting yang dipegang di sini:
--   * semua duit & jumlah = integer rupiah/pcs (tidak ada float, tidak ada pembulatan).
--   * snapshot nama & harga di order_items: riwayat tidak berubah saat katalog diedit.
--   * invarian status ditegakkan CHECK, bukan hanya kode aplikasi.
--   * total = subtotal (tanpa ongkir). Constraint ini + kolom shipping_fee
--     ditambahkan saat fitur ongkir benar-benar ada — lihat docs §3.

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 40),
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  price       integer not null check (price >= 0),
  stock       integer not null default 0 check (stock >= 0),
  image_url   text not null,
  category_id uuid not null references public.categories (id) on delete restrict,
  is_active   boolean not null default true,
  is_featured boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Nomor order harian (WIB) diambil dari tabel ini, bukan dari deret global:
-- nomor tetap pendek & mudah dibaca, dan urutannya reset tiap hari.
create table public.order_number_counters (
  day        date primary key,
  last_value integer not null default 0 check (last_value >= 0)
);

create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  order_number        text not null unique
                      check (order_number ~ '^ORD-[0-9]{8}-[0-9]{4}$'),
  access_token        text not null unique check (access_token ~ '^[0-9a-f]{32}$'),
  idempotency_key     uuid not null unique,
  -- sha256 dari bentuk kanonik item (product_id, qty) yang diurutkan server.
  -- Tujuan: key yang sama dengan isi keranjang berbeda HARUS ditolak, bukan
  -- diam-diam mengembalikan order lain.
  payload_fingerprint text not null check (payload_fingerprint ~ '^[0-9a-f]{64}$'),
  customer_name       text not null check (char_length(customer_name) between 2 and 80),
  -- Menerima 0812…, 62812…, dan +62812… (validator Zod juga menerima ketiganya).
  customer_phone      text not null check (customer_phone ~ '^\+?(62|0)8[1-9][0-9]{6,11}$'),
  customer_address    text check (char_length(customer_address) <= 300),
  customer_note       text check (char_length(customer_note) <= 500),
  delivery_method     text not null check (delivery_method in ('pickup', 'delivery')),
  subtotal            integer not null check (subtotal >= 0),
  total               integer not null check (total >= 0),
  payment_status      text not null default 'UNPAID'
                      check (payment_status in ('UNPAID', 'WAITING_VERIFICATION', 'PAID', 'REJECTED')),
  order_status        text not null default 'PENDING'
                      check (order_status in ('PENDING', 'CONFIRMED', 'PROCESSING', 'COMPLETED', 'CANCELLED', 'EXPIRED')),
  payment_due_at      timestamptz not null default (now() + interval '24 hours'),
  -- Diisi tepat sekali saat stok dikembalikan. Nilai non-null = stok sudah
  -- kembali, jadi restock kedua mustahil walau fungsi dipanggil dua kali.
  stock_restored_at   timestamptz,
  admin_note          text,
  verified_at         timestamptz,
  verified_by         uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint orders_total_matches_subtotal check (total = subtotal),
  constraint orders_delivery_needs_address check (
    delivery_method <> 'delivery' or char_length(coalesce(customer_address, '')) >= 10),

  -- Invarian kombinasi status (lihat docs §6). Masing-masing menutup satu
  -- kelas bug yang tidak boleh mungkin terjadi, dari jalur mana pun:
  constraint orders_paid_final_states check (
    order_status not in ('CONFIRMED', 'PROCESSING', 'COMPLETED') or payment_status = 'PAID'),
  constraint orders_expired_unpaid check (
    order_status <> 'EXPIRED' or payment_status in ('UNPAID', 'REJECTED')),
  constraint orders_cancelled_restocked check (
    order_status not in ('CANCELLED', 'EXPIRED') or stock_restored_at is not null),
  -- WAITING_VERIFICATION hanya boleh menempel pada order PENDING: begitu
  -- order dibatalkan, bukti+status pembayaran diturunkan ke REJECTED.
  constraint orders_waiting_pending check (
    payment_status <> 'WAITING_VERIFICATION' or order_status = 'PENDING')
);

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  -- RESTRICT: produk yang pernah dibeli tidak bisa dihapus, hanya bisa
  -- dinonaktifkan (is_active = false). Riwayat order tetap bisa dibaca.
  product_id    uuid not null references public.products (id) on delete restrict,
  product_name  text not null check (char_length(product_name) between 2 and 120),
  product_price integer not null check (product_price >= 0),
  quantity      integer not null check (quantity between 1 and 99),
  subtotal      integer generated always as (product_price * quantity) stored,
  unique (order_id, product_id)
);

-- Bukti bayar = riwayat append-only. Bukti yang ditolak tetap tersimpan
-- supaya panitia bisa melihat apa yang pernah diunggah pelanggan.
create table public.payment_proofs (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  storage_path     text not null unique check (char_length(storage_path) between 10 and 300),
  mime_type        text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes       integer not null check (size_bytes between 1 and 5242880),
  status           text not null default 'PENDING'
                   check (status in ('PENDING', 'ACCEPTED', 'REJECTED')),
  rejection_reason text check (char_length(rejection_reason) <= 500),
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),

  -- Alasan penolakan wajib ada bila ditolak, dan tidak boleh ada bila tidak.
  constraint payment_proofs_rejection_reason check (
    (status = 'REJECTED' and char_length(coalesce(rejection_reason, '')) >= 3)
    or (status <> 'REJECTED' and rejection_reason is null))
);

-- Daftar putih admin. Peran dibaca dari tabel, BUKAN dari user_metadata
-- (metadata bisa diubah sendiri oleh pemilik akun).
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now()
);
