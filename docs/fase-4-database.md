# FASE 4 — Arsitektur Database & Backend (KARSA)

> **Status:** Rencana final, disetujui (revisi 7 poin sudah digabung).
> **Cakupan dokumen:** ini sumber kebenaran tunggal untuk migrasi `0001`–`0012`
> dan implementasi FASE 4.2–4.8. Dokumen ini TIDAK mengubah kode aplikasi —
> tidak ada migrasi, dependency, atau config yang dibuat oleh dokumen ini.
>
> **Kunci arsitektur:** satu backend Supabase (Postgres + Storage + Auth),
> semua operasi kritis lewat fungsi SQL tunggal (satu transaksi = satu
> atom), RLS default-deny, tanpa service role di aplikasi.

---

## 1. Keputusan Terkunci

Dari persetujuan pengguna (10 poin + 7 revisi):

| # | Keputusan |
|---|---|
| D1 | `payment_proofs` tabel terpisah, **append-only** — riwayat bukti (termasuk yang ditolak) tidak pernah dihapus |
| D2 | `categories` sebagai tabel sederhana (UI sudah memakai untuk filter & hitung) |
| D3 | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (menggantikan anon key legacy); **tidak ada** service role di client |
| D4 | Idempotency key + **fingerprint payload** di DB; validasi wajib di server/DB |
| D5 | Bucket `payment-proofs` **privat**, signed URL, path tak mudah ditebak, validasi ukuran/MIME/jenis |
| D6 | `PENDING`/`CONFIRMED` bisa dibatal; `PAID` tidak lewat flow biasa (refund manual); restock atomic & idempotent; `EXPIRED` untuk order tak dibayar; **tanpa pg_cron di MVP** (dirancang bisa cron nanti) |
| D7 | Admin minimal: daftar, detail, verifikasi approve/reject, update status, cancel. CRUD produk/kategori lewat Supabase Studio |
| D8 | Seed memelihara 8 produk, harga & stok saat ini — **tidak pernah di-reset saat seed dijalankan ulang** |
| D9 | Proyek dev & prod terpisah; implementasi fokus proyek dev; prod tidak disentuh |
| D10 | Gambar produk tetap `public/products/*.svg` (tidak ke Storage) |
| R1 | Fingerprint idempotency: key+payload sama → order lama; key+payload beda → reject; key dipertahankan saat retry; perubahan cart → key baru |
| R2 | Lifecycle expiration lengkap: `WAITING_VERIFICATION` tidak pernah di-expire; proof ditolak punya deadline upload ulang |
| R3 | Audit privilege `private`, execute privilege fungsi, dan storage policy yang memanggil helper — dengan test plan konkret |
| R4 | Refund dipisahkan dari restock; `CANCELLED`/`EXPIRED` tidak boleh direstock dua kali |
| R5 | Matriks kombinasi status valid + CHECK constraint invarian |
| R6 | Seed upsert-by-slug: `price`/`stock` hanya ditulis saat insert pertama |
| R7 | 4 operasi kritis atomic dengan rollback penuh |

---

## 2. ERD

```
 categories ──< products >── order_items >── orders
                                    │            │
                              (FK product_id)  │
                                                │
                                        payment_proofs (append-only)
                                                │
 order_number_counters (1 baris per hari WIB)  admin_users > auth.users
```

- 7 tabel: `categories`, `products`, `orders`, `order_items`,
  `payment_proofs`, `order_number_counters`, `admin_users`.
- Tidak ada view, tidak ada trigger logika bisnis, tidak ada tabel
  `payments` (tidak ada gateway — yang ada adalah bukti transfer manual).
- Skema `private` berisi helper definer (`is_admin`, `order_token_valid`,
  `next_order_number`, `canonical_items`) yang **tidak terekspos** ke Data API.

---

## 3. Skema Final (DDL)

```sql
-- 0001
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 0002
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 2 and 40),
  slug       text not null unique check (slug ~ '^[a-z0-9-]+$'),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null check (char_length(name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  price       integer not null check (price >= 0),          -- rupiah utuh
  stock       integer not null default 0 check (stock >= 0), -- anti-oversell terakhir
  image_url   text not null,
  category_id uuid not null references public.categories(id) on delete restrict,
  is_active   boolean not null default true,
  is_featured boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.order_number_counters (
  day        date primary key,        -- tanggal WIB
  last_value integer not null default 0
);

create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique check (order_number ~ '^ORD-[0-9]{8}-[0-9]{4}$'),
  access_token      text not null unique check (char_length(access_token) = 32),
  idempotency_key   uuid not null unique,
  payload_fingerprint text not null check (payload_fingerprint ~ '^[0-9a-f]{64}$'),
  customer_name     text not null check (char_length(customer_name) between 2 and 80),
  customer_phone    text not null check (customer_phone ~ '^(62|0)8[1-9][0-9]{6,11}$'),
  customer_address  text check (char_length(customer_address) <= 300),
  customer_note     text check (char_length(customer_note) <= 500),
  delivery_method   text not null check (delivery_method in ('pickup','delivery')),
  subtotal          integer not null check (subtotal >= 0),
  total             integer not null check (total >= 0),
  payment_status    text not null default 'UNPAID'
                    check (payment_status in ('UNPAID','WAITING_VERIFICATION','PAID','REJECTED')),
  order_status      text not null default 'PENDING'
                    check (order_status in ('PENDING','CONFIRMED','PROCESSING','COMPLETED','CANCELLED','EXPIRED')),
  payment_due_at    timestamptz not null default (now() + interval '24 hours'),
  stock_restored_at timestamptz,          -- guard idempotensi restock
  admin_note        text,
  verified_at       timestamptz,
  verified_by       uuid references auth.users(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- Invarian status (lihat §6)
  check (total = subtotal),
  check (delivery_method <> 'delivery' or customer_address is not null),
  constraint orders_paid_final_states check (
    order_status not in ('CONFIRMED','PROCESSING','COMPLETED') or payment_status = 'PAID'),
  constraint orders_expired_unpaid check (
    order_status <> 'EXPIRED' or payment_status in ('UNPAID','REJECTED')),
  constraint orders_cancelled_restocked check (
    order_status not in ('CANCELLED','EXPIRED') or stock_restored_at is not null),
  constraint orders_waiting_pending check (
    payment_status <> 'WAITING_VERIFICATION' or order_status = 'PENDING')
);

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete restrict,
  product_name  text not null,          -- snapshot
  product_price integer not null check (product_price >= 0),  -- snapshot
  quantity      integer not null check (quantity between 1 and 99),
  subtotal      integer generated always as (product_price * quantity) stored,
  unique (order_id, product_id)
);

create table public.payment_proofs (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders(id) on delete cascade,
  storage_path     text not null unique,       -- {order_number}/{token}/{uuid}.{ext}
  mime_type        text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  size_bytes       integer not null check (size_bytes between 1 and 5242880),
  status           text not null default 'PENDING'
                   check (status in ('PENDING','ACCEPTED','REJECTED')),
  rejection_reason text,
  reviewed_at      timestamptz,
  reviewed_by      uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now()
);

create table public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);

-- 0003
create index products_category_idx       on public.products (category_id);
create index products_active_created_idx on public.products (created_at desc) where is_active;
create index products_featured_idx       on public.products (created_at desc) where is_active and is_featured;
create index categories_order_idx        on public.categories (sort_order, name);
create index orders_payment_queue_idx    on public.orders (payment_status, created_at desc);
create index orders_status_idx           on public.orders (order_status, created_at desc);
create index orders_due_idx              on public.orders (payment_due_at) where order_status = 'PENDING';
create index order_items_order_idx       on public.order_items (order_id);
create index order_items_product_idx     on public.order_items (product_id);
create index payment_proofs_order_idx    on public.payment_proofs (order_id, created_at desc);
create unique index payment_proofs_one_pending_idx
  on public.payment_proofs (order_id) where status = 'PENDING';
```

**Catatan:**
- `orders.total = subtotal` — tanpa ongkir. Constraint ini dihapus saat fitur
  ongkir masuk (satu migrasi kecil), kolom `shipping_fee` baru ditambahkan
  saat itu. `ponytail:` jangan menambah kolom ongkir sekarang (YAGNI).
- `access_token` = 32 karakter hex (`encode(gen_random_bytes(16),'hex')`) —
  cocok dengan regex validator existing (`min 16`).
- `order_items.subtotal` kolom *generated* → mustahil tidak konsisten.
- Partial unique `payment_proofs_one_pending_idx` → dua bukti "menunggu
  verifikasi" mustahil, bahkan jika ada bug di fungsi.

---

## 4. Helper Schema `private` (0004)

Semua helper: `security definer`, `set search_path = ''`, nama tabel
fully-qualified di body (kebal terhadap search_path hijacking caller).

```sql
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_admin() from public, anon;
grant  execute on function private.is_admin() to authenticated;

create or replace function private.order_token_valid(p_order_number text, p_access_token text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.orders
    where order_number = p_order_number
      and access_token = p_access_token
      and char_length(coalesce(p_access_token, '')) = 32
  );
$$;
revoke execute on function private.order_token_valid(text, text) from public;
grant  execute on function private.order_token_valid(text, text) to anon, authenticated;

create or replace function private.next_order_number() returns text
language sql security definer set search_path = ''
as $$
  insert into public.order_number_counters (day, last_value)
  values ((now() at time zone 'Asia/Jakarta')::date, 1)
  on conflict (day) do update set last_value = public.order_number_counters.last_value + 1
  returning 'ORD-' || to_char(((now() at time zone 'Asia/Jakarta')::date), 'YYYYMMDD')
           || '-' || lpad(last_value::text, 4, '0');
$$;
-- TIDAK ada grant keluar: hanya dipanggil dari fungsi definer lain.

-- Validasi + normalisasi payload items (dipakai place_order untuk fingerprint):
-- input  jsonb array [{"product_id":"uuid","quantity":n}, …]
-- output jsonb array ["uuid",n] … digabung per product_id, diurutkan, deterministik
-- aturan: 1–50 baris, product_id valid uuid, quantity integer 1–99,
--         jumlah gabungan per produk ≤ 99; selain itu → RAISE (ditangkap caller)
create or replace function private.canonical_items(p_items jsonb) returns jsonb
language plpgsql immutable security definer set search_path = ''
as $$ … sesuai aturan di atas … $$;
revoke execute on function private.canonical_items(jsonb) from public, anon, authenticated;
```

**Poin audit yang harus benar (dijalankan di gate 4.2, lihat §11):**
- `has_schema_privilege('anon','private','usage')` = **false** (anon tidak bisa memanggil fungsi `private.*` secara langsung).
- `private.is_admin` hanya bisa dieksekusi `authenticated`.
- `private.order_token_valid` bisa dieksekusi `anon + authenticated` — **wajib**, karena policy storage dievaluasi dengan role pemanggil (anon untuk unggah pelanggan) dan helper inilah yang membaca `orders` sebagai definer.
- `private.next_order_number` & `private.canonical_items` **tanpa grant keluar** — hanya bisa lewat `place_order` yang definer.
- Semua definer memakai `search_path=''` + qualified name → lolos audit `supabase db advisors` (temuan `definer` = 0).

---

## 5. Kontrak RPC (0005–0008)

Semua fungsi public: `security definer`, `set search_path = ''`, grant
eksplisit di §7. Fungsi admin memulai body dengan:

```sql
if not private.is_admin() then
  raise exception 'FORBIDDEN' using errcode = '42501';
end if;
```

Kegagalan yang **dapat diharapkan** (stok, mismatch idempotensi, state
ilegal) dikembalikan sebagai JSON terstruktur `{"ok":false,"code":…}` —
bukan `RAISE` — agar mudah dipetakan di TypeScript. `RAISE` hanya untuk
safety net internal (decrement 0 baris) yang berarti ada bug.

### 5.1 `place_order` (0005)

```
public.place_order(
  p_idempotency_key  uuid,
  p_customer_name    text,
  p_customer_phone   text,
  p_delivery_method  text,
  p_customer_address text,   -- null boleh
  p_customer_note    text,   -- null boleh
  p_items            jsonb   -- [{"product_id":"…","quantity":2}, …]
) returns jsonb
```

Alur (satu transaksi):
1. `v_canon := private.canonical_items(p_items)` → gagal = `{"ok":false,"code":"INVALID_ITEMS"}`.
2. `v_fingerprint := encode(digest(v_canon::text,'sha256'),'hex')` (bentuk kanonik deterministik → fingerprint sama untuk purchase yang sama).
3. `select … from orders where idempotency_key = p_key for update`:
   - ada + fingerprint cocok → **kembalikan order lama** `{ok:true, existing:true, order_number, access_token, total}`.
   - ada + fingerprint beda → `{ok:false, code:"IDEMPOTENCY_PAYLOAD_MISMATCH"}` (nol penulisan).
   - tidak ada → lanjut.
4. Kunci produk: `select id, name, stock, price from products where id = any(…) and is_active order by id for update` (urutan `id` tetap = bebas deadlock).
5. Stok kurang → `{"ok":false,"code":"STOCK_INSUFFICIENT","issues":[{"product_id","name","available","requested"}]}` — **belum ada penulisan** saat ini.
6. `subtotal = Σ price×qty` (harga dari tabel).
7. `insert into orders (…) values (…, private.next_order_number(), encode(gen_random_bytes(16),'hex'), p_idempotency_key, v_fingerprint, …)`.
8. `insert into order_items` — nama & harga dari tabel; `subtotal` generated.
9. Per produk: `update products set stock = stock − qty where id = … and stock >= qty`; `get diagnostics row_count` = 0 → `RAISE` (safety net; rollback total).
10. `EXCEPTION WHEN unique_violation` (di step 7, balapan dua submit key sama):
    subtransaksi ter-rollback, baca baris pemenang yang sudah commit,
    kembalikan hasilnya. **Tidak ada order ganda.**
11. Return `{ok:true, order_number, access_token, total}`.

Grant: `anon, authenticated`.

### 5.2 `submit_payment_proof` (0006)

```
public.submit_payment_proof(
  p_order_number text, p_access_token text,
  p_storage_path text, p_mime_type text, p_size_bytes int
) returns jsonb
```
Aturan (satu transaksi):
1. `private.order_token_valid(p_order_number, p_access_token)` → selain itu `{ok:false, code:"INVALID_TOKEN"}`.
2. `p_storage_path` harus berawalan `{p_order_number}/{p_access_token}/` (tanpa slash di tengah) → cegah menempel path orang lain.
3. `p_mime_type` ∈ whitelist, `p_size_bytes` 1–5 MB (check constraint tabel jadi lapis kedua).
4. Order: `payment_status ∈ {UNPAID, REJECTED}` dan `order_status = 'PENDING'` → selain itu `{ok:false, code:"INVALID_STATE"}`.
5. Tidak ada proof `PENDING` (diindex juga oleh unique partial index).
6. `insert into payment_proofs (status PENDING)` + `update orders set payment_status='WAITING_VERIFICATION'`.

Grant: `anon, authenticated` (pelanggan mengunggah tanpa login).

### 5.3 `admin_verify_payment` (0006)

```
public.admin_verify_payment(p_order_id uuid, p_approve boolean, p_note text) returns jsonb
```
- Cek `is_admin()` di awal.
- `select … from orders where id = p_order_id for update`.
- Approve (hanya dari `WAITING_VERIFICATION`): proof `PENDING → ACCEPTED`
  (`reviewed_at/by`), order `payment_status='PAID'`, `verified_at/by`,
  dan `order_status: PENDING → CONFIRMED` (satu UPDATE `set payment_status, order_status` —
  supaya CHECK `orders_paid_final_states` tidak dilanggar di tengah).
- Reject (wajib `p_note`, hanya dari `WAITING_VERIFICATION`): proof
  `PENDING → REJECTED` + `rejection_reason`, order `payment_status='REJECTED'`,
  `admin_note`, dan **`payment_due_at = now() + 24 jam` (re-arm)** —
  deadline upload ulang berjalan dari penolakan.
- State lain / klik dua kali → `{ok:false, code:"INVALID_STATE"}` (no-op aman).

### 5.4 `admin_set_order_status` (0007)

`public.admin_set_order_status(p_order_id uuid, p_status text)`
- Hanya maju: `CONFIRMED → PROCESSING → COMPLETED`.
- `COMPLETED` hanya jika `payment_status='PAID'` (juga dijaga CHECK).
- Status lain / mundur / final → `{ok:false, code:"INVALID_STATE"}`.

### 5.5 `admin_cancel_order` (0007) — aturan lengkap §7.2

### 5.6 `expire_unpaid_orders` (0007) — aturan lengkap §7.3

### 5.7 `get_order` (0008)

```
public.get_order(p_order_number text, p_access_token text) returns jsonb
```
- Stabil, definer; token salah / order tak ada / order tidak punya status
  yang boleh dilihat pelanggan → **`null`** (satu hasil, tidak
  membocorkan keberadaan order; UI memakai pesan generik sama).
- Return: field order + `items[]` + `latest_proof`
  (`{storage_path, status, rejection_reason, created_at}` dari proof
  terbaru; `null` jika belum ada).
- URL signed **tidak** termasuk di RPC; halaman membuat via
  `createSignedUrl(path, 60)` setelah `get_order` sukses.
- Grant: `anon, authenticated`.

---

## 6. Matriks Kombinasi Status

Kombinasi **sah** `payment_status × order_status`:

| order_status | UNPAID | WAITING_VERIFICATION | PAID | REJECTED |
|---|---|---|---|---|
| PENDING | ✅ | ✅ | — | ✅ |
| CONFIRMED / PROCESSING / COMPLETED | — | — | ✅ | — |
| CANCELLED | ✅ | — | ✅ | ✅ |
| EXPIRED | ✅ | — | — | ✅ |

(CANCELLED + WAITING_VERIFICATION tidak pernah terjadi: cancel pada
order PENDING+WAITING_VERIFICATION menurunkan proof ke REJECTED, sehingga
kombinasi akhir selalu CANCELLED + REJECTED.)

Dua lapis penegakan:
1. **CHECK constraint** di `orders` (invarian — tak bisa dilanggar dari jalur apa pun):

   ```sql
   check (order_status not in ('CONFIRMED','PROCESSING','COMPLETED') or payment_status = 'PAID')
   check (order_status <> 'EXPIRED' or payment_status in ('UNPAID','REJECTED'))
   check (order_status not in ('CANCELLED','EXPIRED') or stock_restored_at is not null)
   check (payment_status <> 'WAITING_VERIFICATION' or order_status = 'PENDING')
   ```
   Akibat: `PAID+EXPIRED` mustahil, `UNPAID+COMPLETED` mustahil,
   `CANCELLED`/`EXPIRED` tanpa restock mustahil.
2. **Guard di fungsi** (transisi) — tabel transisi:

```
baru            → PENDING/UNPAID, due = now()+24j                       (place_order)
PENDING:
  UNPAID|REJECTED → WAITING_VERIFICATION                                 (submit_payment_proof)
  WAITING_VERIFICATION → PAID, order → CONFIRMED                         (verify approve)
  WAITING_VERIFICATION → REJECTED, due di-re-arm +24j                   (verify reject)
  UNPAID|REJECTED → (due lewat) EXPIRED + restock                        (expire_unpaid_orders)
  UNPAID|REJECTED|WAITING_VERIFICATION → CANCELLED + restock            (admin_cancel_order;
   saat WAITING_V: proof & payment diturunkan ke REJECTED)
CONFIRMED → PROCESSING → COMPLETED                                        (admin_set_order_status)
CONFIRMED (+PAID) → CANCELLED + restock + refund manual                   (admin_cancel_order)
```

---

## 7. Idempotency, Cancellation, Refund, Expiration, Restock

### 7.1 Idempotency + fingerprint (revisi #1)

**Klien (di form checkout, FASE 4.4):**
```tsx
const cartSig = cartItems.map(i => `${i.productId}×${i.quantity}`).sort().join("|");
const [sig, setSig] = useState(cartSig);
const [idempotencyKey, setIdempotencyKey] = useState(crypto.randomUUID);
if (sig !== cartSig) { setSig(cartSig); setIdempotencyKey(crypto.randomUUID()); }
// <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
```
- Perubahan keranjang → signature berubah → **key baru** (pola adjust-state
  saat render React). Key lama tidak mungkin dipakai untuk cart baru.
- Validasi error / stok kurang → order belum dibuat, key **tidak
  terkonsumsi** → retry dengan key sama aman (justru yang diharapkan).
- Perubahan nama/alamat/catatan saja **tidak** mengubah key (fingerprint
  mewakili *apa yang dibeli*, bukan data kontak).
- Server memvalidasi key: `z.uuid()` — kosong/invalid → error form
  ("Muat ulang halaman checkout").

**Server/DB** (lihat §5.1): key sama + fingerprint sama → order lama;
key sama + fingerprint beda → `IDEMPOTENCY_PAYLOAD_MISMATCH`; balapan
paralel key sama → `unique_violation` → pembacaan pemenang → hasil sama.

**Batasan yang diterima (didokumentasikan):** refresh halaman setelah
submit sukses tapi redirect hilang → key baru → order kedua (unpaid)
mungkin muncul. Dampak: bukan pembayaran ganda; bisa dibatalkan admin
atau auto-expired. `ponytail:` MVP menerima; perbaiki dengan
persist key di sessionStorage hanya jika kasus ini nyata terjadi.

### 7.2 Cancellation, refund, restock (revisi #4)

| Kondisi | Izin | Hasil |
|---|---|---|
| `PENDING` + UNPAID/REJECTED | admin cancel + alasan | `CANCELLED` + restock; **tanpa refund** |
| `PENDING` + WAITING_VERIFICATION | admin cancel + alasan | `CANCELLED` + restock; proof `PENDING → REJECTED` **dan** `payment_status` diturunkan ke `REJECTED` (alasan: pesanan dibatalkan); refund manual **bila** uangnya ternyata masuk (catat di `admin_note`) |
| `CONFIRMED` + PAID | admin cancel + alasan **wajib** + menyatakan barang belum diserahkan | `CANCELLED` + restock + **refund manual terpisah** |
| `PROCESSING` / `COMPLETED` | ❌ | `INVALID_STATE` — barang sudah keluar |
| `CANCELLED` / `EXPIRED` | — | no-op `NO_CHANGE` |

**Restock (otomatis, atomic, idempotent) — pola guard dua lapis:**
```sql
update public.orders
   set order_status = 'CANCELLED',
       payment_status = case
         when payment_status = 'WAITING_VERIFICATION' then 'REJECTED'
         else payment_status end,   -- jaga CHECK orders_waiting_pending
       admin_note = p_reason,
       stock_restored_at = now(), updated_at = now()
 where id = p_order_id
   and order_status in ('PENDING','CONFIRMED')
   and stock_restored_at is null          -- guard kedua
 for update;
-- jika order tadinya WAITING_VERIFICATION, proof juga diturunkan:
update public.payment_proofs
   set status = 'REJECTED',
       rejection_reason = 'Pesanan dibatalkan: ' || coalesce(p_reason, '-'),
       reviewed_at = now(), reviewed_by = auth.uid()
 where order_id = p_order_id and status = 'PENDING';
-- restock HANYA jika row_count = 1:
update public.products p set stock = p.stock + oi.quantity, updated_at = now()
  from public.order_items oi
 where oi.order_id = p_order_id and oi.product_id = p.id;
```
`FOR UPDATE` pada baris order menserialisasi dua panggilan paralel:
panggilan kedua dapat 0 baris → stok tidak disentuh. CHECK
`orders_cancelled_restocked` + index unique membuat **restock dua kali
mustahil** dari lapisan mana pun.

**Refund ≠ restock:** refund tidak ada di sistem (tanpa gateway).
Refund = aksi manual panitia, wajib dicatat di `admin_note`.
`ponytail:` tabel `refunds` (status/tanggal/oleh) ditambahkan saat
volume refund > ~10/bulan; sampai itu `admin_note` cukup.

### 7.3 Expiration tanpa pg_cron (revisi #2)

```
payment_due_at:
  dibuat order           → now() + 24 jam
  proof ditolak (reject) → di-re-arm: now() + 24 jam  (deadline upload ulang)
```

`expire_unpaid_orders()` (RPC admin, idempotent, return jumlah diproses):
```
for setiap order: order_status = 'PENDING'
                  and payment_status in ('UNPAID','REJECTED')
                  and payment_due_at < now()
→ CANCEL… tidak: EXPIRED + restock (guard stock_restored_at, pola §7.2)
```
- **`WAITING_VERIFICATION` tidak di-expire** — baik karena WHERE clause
  maupun CHECK `orders_expired_unpaid`. Uang yang sedang diverifikasi
  tidak boleh bertabrakan dengan peng-expiran order.
- Anti-gantung untuk antrean verifikasi: dashboard admin menampilkan
  antrean **oldest-first** + statistik "menunggu verifikasi > 48 jam".
  SLA-nya adalah proses admin (copy pelanggan sudah berkomitmen
  "maksimal 1×24 jam"), bukan sistem.
- **MVP:** tombol "Proses order kedaluwarsa" di dashboard memanggil
  fungsi ini. **Nanti (tanpa perubahan arsitektur):**
  `select cron.schedule('expire-orders','* * * * *', 'select public.expire_unpaid_orders()')`
  — pg_cron memanggil fungsi yang sama; tabel, fungsi, UI tak berubah.
  Itulah sebabnya deadline adalah kolom, bukan interval di kode.
- `get_order` mengembalikan `payment_due_at` → halaman pesanan/pembayaran
  menampilkan deadline (termasuk deadline upload ulang setelah REJECTED).

### 7.4 Konfirmasi atomicity (revisi #7)

Setiap operasi = satu fungsi SQL = satu transaksi. Satu kegagalan →
rollback total:

| Operasi | Yang commit bersama |
|---|---|
| `place_order` | counter harian + `orders` + `order_items` + decrement stok (decrement kondisional `stock >= qty`; 0 baris → RAISE → semua rollback termasuk nomor order yang sudah diambil) |
| `admin_cancel_order` | status CANCELLED + `stock_restored_at` + restock produk + proof PENDING→REJECTED (jika ada) |
| `expire_unpaid_orders` | seluruh batch dalam satu transaksi; gagal → rollback semua; retry aman (idempotent via guard) |
| `admin_verify_payment` | baris proof (ACCEPTED/REJECTED + reviewed_by) + payment_status + order_status + re-arm due_at (jika reject) |

Satu urutan non-atomik disengaja: upload Storage → RPC
`submit_payment_proof` (jika RPC gagal, file yatim di Storage). Dampak
kosmetik (path tak terbaca publik, riwayat di tabel tetap utuh);
pembersihan opsional di masa depan.

---

## 8. Keamanan

### 8.1 RLS

Semua tabel `public`: `enable row level security` (default deny).

```sql
create policy categories_public_read on public.categories
  for select to anon, authenticated using (true);

create policy products_public_read on public.products
  for select to anon, authenticated using (is_active);

create policy orders_admin_read on public.orders
  for select to authenticated using ((select private.is_admin()));

create policy order_items_admin_read on public.order_items
  for select to authenticated using ((select private.is_admin()));

create policy payment_proofs_admin_read on public.payment_proofs
  for select to authenticated using ((select private.is_admin()));

create policy admin_users_self_read on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));
```

- **Tidak ada policy** untuk `anon` pada `orders`/`order_items`/
  `payment_proofs` → pelanggan tidak bisa membaca tabel order sama
  sekali; akses hanya lewat `get_order(no, token)` yang definer.
- **Tidak ada policy UPDATE** untuk admin pada `orders` → transisi
  status tidak bisa diubah ad-hoc lewat Data API; semua tulis lewat
  RPC yang memegang aturan transisi.

```sql
alter table … enable row level security;   -- semua 7 tabel public
```

### 8.2 Grant Data API (breaking change 2026: tabel baru TIDAK auto-expose)

```sql
grant usage on schema public to anon, authenticated;

grant select on public.categories, public.products to anon, authenticated;
grant select on public.orders, public.order_items, public.payment_proofs,
                 public.admin_users to authenticated;            -- tetap dibatasi RLS
revoke all on public.order_number_counters from anon, authenticated;
revoke all on public.orders, public.order_items, public.payment_proofs from anon;

grant execute on function public.place_order(uuid, text, text, text, text, text, jsonb)
  to anon, authenticated;
grant execute on function public.get_order(text, text) to anon, authenticated;
grant execute on function public.submit_payment_proof(text, text, text, text, integer)
  to anon, authenticated;
grant execute on function public.admin_verify_payment(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_order_status(uuid, text)       to authenticated;
grant execute on function public.admin_cancel_order(uuid, text)          to authenticated;
grant execute on function public.expire_unpaid_orders()                  to authenticated;
```

### 8.3 Storage (bucket `payment-proofs`, privat)

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs','payment-proofs', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Path: payment-proofs/{order_number}/{access_token}/{uuid}.{ext}
create policy proofs_insert_owner on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] ~ '^ORD-[0-9]{8}-[0-9]{4}$'
    and private.order_token_valid((storage.foldername(name))[1],
                                  (storage.foldername(name))[2])
  );

create policy proofs_select_owner on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'payment-proofs'
    and private.order_token_valid((storage.foldername(name))[1],
                                  (storage.foldername(name))[2])
  );

create policy proofs_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'payment-proofs' and (select private.is_admin()))
  with check (bucket_id = 'payment-proofs' and (select private.is_admin()));
```

Properti kunci:
- Bucket `public = false`; tidak ada endpoint publik permanen.
- Ketidaktebakan dua lapis: token 32-hex (rahasia order) + UUID acak per unggahan; nama asli file tidak dipakai.
- Ukuran & MIME ditegakkan **dua kali**: setting bucket + check constraint kolom `payment_proofs`.
- Tidak ada policy `update`/`delete` untuk `anon` → file riwayat utuh (sesuai D1).
- Akses manusia selalu lewat `createSignedUrl(path, 60)` yang dibuat
  server setelah `get_order` sukses (pelanggan) atau setelah `is_admin()` (admin).

### 8.4 Auth admin

- Supabase Auth email+password; **signup dimatikan** (`enable_signup = false`
  di `supabase/config.toml`); akun dibuat panitia manual.
- Akun admin lokal (Studio dimatikan, jadi tidak lewat Dashboard):
  `npm run admin:create` — membuat/mereset user Auth lewat Auth Admin API
  **hanya saat seeding**, lalu mendaftarkan baris `admin_users`. Aplikasi
  runtime tetap tanpa service role. `supabase db reset` menghapus
  `auth.users`, jadi jalankan ulang setelah reset.
- Gerbang peran = baris di `admin_users` (bukan `user_metadata` —
  user-editable).
- `src/proxy.ts` (Next 16): cek optimistis → redirect `/admin/login` bila
  tanpa cookie sesi. Proxy bukan otorisasi final.
- Layout admin (server component): `auth.getUser()` + `is_admin()` —
  inilah otorisasi sebenarnya.
- RPC admin: cek `private.is_admin()` di dalam body (lapis kedua, lihat §5).
- `auth.uid()` bekerja di fungsi definer karena Supabase menyet
  `request.jwt.claims` ke Postgres; helper memakai `(select auth.uid())`
  yang membaca klaim request saat itu.

### 8.5 Secret & env

| Var | Di mana |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | client + server (kunci publik, aman di client) |
| `ADMIN_WHATSAPP_NUMBER` | server only |

- Tidak ada service role di proyek ini.
- `.env.example` diberi catatan: publishable key menggantikan anon key
  legacy; bila masih memakai anon, kode tetap bekerja
  (publishable diprioritaskan, fallback anon didokumentasikan di
  `src/lib/supabase/env.ts` FASE 4.2).
- Token order di query string → `Referrer-Policy: strict-origin-when-cross-origin`
  (default Next); token tidak pernah dikirim ke pihak ketiga.

---

## 9. Modul Klien (FASE 4.2)

| File | Isi |
|---|---|
| `src/lib/supabase/server.ts` | `createServerClient` (@supabase/ssr, cookie storage) — untuk RSC & Server Actions |
| `src/lib/supabase/browser.ts` | `createBrowserClient` — hanya untuk Auth admin (login/logout) |
| `src/lib/db/catalog.ts` | ditulis ulang → query tabel; **tanda tangan fungsi & tipe tidak berubah** |
| `src/lib/db/orders.ts` | ditulis ulang → wrapper RPC; bentuk `Order` tidak berubah (+ `EXPIRED`, `paymentDueAt`) |
| `src/lib/db/mock-data.ts` | **dihapus** (FASE 4.3) |
| `src/lib/status.ts` | tambah meta `EXPIRED` |
| `src/types/index.ts` | `OrderStatus += 'EXPIRED'`; `Order` + `paymentDueAt`, `stockRestoredAt` |
| `package.json` | `@supabase/supabase-js` dideklarasikan eksplisit (kini transitif via `@supabase/ssr`) |

---

## 10. Seed (D8 + revisi #6)

`supabase/seed.sql` — upsert by slug, **`price` & `stock` hanya saat insert pertama**:

```sql
insert into public.categories (slug, name, sort_order)
values ('pakaian','Pakaian',1), ('aksesori','Aksesori',2),
       ('peralatan','Peralatan',3), ('camilan','Camilan',4)
on conflict (slug) do update
  set name = excluded.name, sort_order = excluded.sort_order;

insert into public.products
  (slug, name, description, price, stock, image_url,
   category_id, is_active, is_featured)
values
  ('kaos-karsa-2026','Kaos KARSA 2026',
   'Kaos katun combed 30s dengan sablon plastisol. …', 95000, 42,
   '/products/kaos-karsa.svg',
   (select id from public.categories where slug='pakaian'), true, true),
  -- … 7 produk lain, harga & stok PERSIS mock-data.ts saat ini
on conflict (slug) do update set
  name        = excluded.name,
  description = excluded.description,
  image_url   = excluded.image_url,
  is_active   = excluded.is_active,
  is_featured = excluded.is_featured,
  category_id = excluded.category_id;
  -- CATATAN SENGJA: price, stock, created_at TIDAK di-update.
```

Perilaku yang dijamin:
- Seed dijalankan ulang di dev DB yang sedang diuji → **harga & stok
  tidak berubah**; hanya baris yang hilang yang ditambahkan kembali.
- Perubahan harga/stok adalah aksi manual (Studio/SQL) pemilik DB
  running — seed tidak ikut campur.
- Satu-satunya reset penuh = `supabase db reset` lokal (menghapus DB
  dulu — definisi reset; header seed menuliskannya).

8 produk seed (harga & stok saat ini, dari `mock-data.ts`):

| slug | nama | harga | stok | kategori | featured |
|---|---|---:|---:|---|---|
| kaos-karsa-2026 | Kaos KARSA 2026 | 95.000 | 42 | pakaian | ✅ |
| hoodie-panitia | Hoodie Panitia | 165.000 | 18 | pakaian | ✅ |
| totebag-kanvas | Totebag Kanvas | 65.000 | 55 | aksesoris | ✅ |
| sticker-pack | Sticker Pack (5 pcs) | 25.000 | 120 | aksesoris | |
| lanyard-id | Lanyard + ID Holder | 30.000 | 80 | aksesoris | |
| tumbler-500ml | Tumbler 500 ml | 89.000 | 24 | peralatan | ✅ |
| snack-box | Snack Box Kegiatan | 35.000 | 60 | camilan | |
| payung-lipat | Payung Lipat | 75.000 | 9 | peralatan | |

---

## 11. Urutan Migrasi & Test Plan (revisi #3)

| # | File | Isi | Gagal jika |
|---|---|---|---|
| 01 | `0001_extensions_schemas.sql` | pgcrypto, skema `private`, revoke | — |
| 02 | `0002_tables.sql` | 7 tabel + semua CHECK (termasuk 4 invarian status) | constraint salah tipe |
| 03 | `0003_indexes.sql` | semua index §3 | duplikat index |
| 04 | `0004_helpers.sql` | helper `private.*` + revoke/grant | search_path tak dipin |
| 05 | `0005_place_order.sql` | `public.place_order` | uji balapan gagal |
| 06 | `0006_payment.sql` | `submit_payment_proof`, `admin_verify_payment` | state ilegal lolos |
| 07 | `0007_admin_orders.sql` | `admin_set_order_status`, `admin_cancel_order`, `expire_unpaid_orders` | restock dobel |
| 08 | `0008_tracking.sql` | `get_order` | token salah tetap mengembalikan data |
| 09 | `0009_rls.sql` | enable RLS + 6 policy §8.1 | ada tabel tanpa RLS |
| 10 | `0010_grants.sql` | grant §8.2 | `orders` terbaca anon |
| 11 | `0011_storage.sql` | bucket + 3 policy §8.3 | file publik |
| 12 | `0012_seed.sql` | seed idempotent §10 | harga/stok berubah |

`supabase/seed.sql` = isi 0012 (untuk `supabase db reset`).
Urutan wajib: tabel → fungsi → RLS → grant (tidak ada jendela tanpa policy).

`0011_storage.sql` dijaga `to_regclass('storage.objects')`: kalau storage-api
tidak bisa jalan (Docker Desktop bermasalah), migrasi tetap sukses dan
`scripts/db-checks.mjs` yang bootstrap skema storage minimal lalu memasang
bucket + 3 policy. Di Supabase hosted guard ini tidak pernah aktif.

**Test plan privilege & storage (gate 4.2/4.5/4.8, nanti jadi
`scripts/db-checks.mjs`):**

Privilege `private` (revisi #7 — mengoreksi rancangan awal):
1. `has_schema_privilege('anon','private','usage')` → **true**; demikian juga
   `authenticated`. USAGE skema WAJIB diberikan karena policy RLS (termasuk
   policy Storage) dievaluasi sebagai role pemanggil dan memanggil
   `private.order_token_valid()`. JavaScript tidak pernah bisa memanggil
   helper ini lewat REST: skema `private` tidak terdaftar di `[api] schemas`,
   jadi `/rest/v1/rpc/is_admin` → 404. Pembatasan nyata ada di GRANT EXECUTE
   per fungsi, bukan di USAGE skema.
2. Audit grant per fungsi via `pg_proc` + `pg_has_role`:
   - `private.is_admin` → hanya `authenticated`.
   - `private.order_token_valid` → `anon + authenticated` (wajib; dipakai policy storage).
   - `private.next_order_number`, `private.canonical_items` → **nol** grant keluar.
3. Exposure via REST (publishable key, `curl`):
   - `POST /rest/v1/rpc/is_admin` → **404** (skema `private` tak terekspos REST).
   - `GET /rest/v1/orders` sebagai anon → **ditolak** (401 di PostgREST 16,
     403 di versi lain); sebagai authenticated non-admin → kosong (RLS).
   - `GET /rest/v1/products` sebagai anon → **200**.
4. `supabase db advisors`: temuan security-definer = 0.

Storage policy:

| Uji | Ekspektasi |
|---|---|
| Upload `{no sah}/{token sah}/{uuid}.jpg` (order UNPAID/REJECTED, tanpa proof pending) | 201 |
| Upload dengan token salah / order tak ada / prefix path tak standar | 403 |
| `GET /storage/v1/object/public/payment-proofs/…` | 404 (privat) |
| Signed URL 60 detik yang dibuat server | terbaca; tanpa signed URL → 400/403 |
| `UPDATE`/`DELETE` objek oleh anon | 403 |
| Konsistensi: token validasi storage = token RPC (`order_token_valid` di kedua jalur, regex `^ORD-[0-9]{8}-[0-9]{4}$` pada folder) | lolos |

---

## 12. Implementation Steps & Gates

| Fase | Pekerjaan | Gate (bukti selesai) |
|---|---|---|
| **4.1** | Dokumen ini | Disetujui pengguna ✅ |
| **4.2** | `supabase init` + `config.toml`; migrasi 01–12 di proyek **dev**; `seed.sql`; `src/lib/supabase/{server,browser}.ts`; `.env.example` (+publishable key, catatan anon legacy); deklarasikan `@supabase/supabase-js`; DB types generate | `db advisors` bersih · test privilege §11 lolos · anon: produk 200, orders 403 · seed = 8 produk identik |
| **4.3** | `catalog.ts` → query Supabase; hapus `mock-data.ts` | smoke 01–03 lulus; UI tak berubah |
| **4.4** | `orders.ts` → `place_order`; `checkout.ts` memetakan `code`; hidden field `idempotencyKey` + rotasi key di form; meta `EXPIRED`; tampilkan `payment_due_at` di halaman pesanan/pembayaran | balapan 2 checkout stok 1 → 1 sukses 1 gagal · submit ganda → 1 order · retry key sama payload sama → order lama · key sama payload beda → MISMATCH · `stock >= 0` |
| **4.5** | bucket + policy; `submit_payment_proof`; upload via action (anon client, bukan service role); signed URL thumbnail; re-upload setelah REJECTED (termasuk deadline di UI) | upload sah → WAITING_VERIFICATION · upload saat WAITING_V ditolak · >5MB/MIME salah ditolak · token/path palsu ditolak · file tak bisa diakses tanpa signed URL |
| **4.6** | `get_order` menggantikan lookup Map; `track.ts` + halaman pesanan/pembayaran | token benar → terbuka; salah → pesan generik; tanpa token → 404; deadline tampil |
| **4.7** | Auth email+password (signup mati), `admin_users`, `proxy.ts`, layout admin `getUser()+is_admin()`, dashboard minimal: daftar (oldest-first + statistik), detail, approve/reject (alasan wajib), set status, cancel (alasan + konfirmasi barang belum diserahkan untuk PAID), tombol "Proses order kedaluwarsa", logout | anon/non-admin ditolak · transisi ilegal ditolak · cancel 2× → restock 1× · approve → CONFIRMED · reject → REJECTED + due re-arm · expire → PENDING+UNPAID lewat due jadi EXPIRED+restock |
| **4.8** | `scripts/db-checks.mjs` (isi §11), konkurensi, idempotensi, RLS per peran, storage matrix, `smoke.mjs` diperbarui (stok dinamis, alur admin, perbaikan flaky `[role=alert]` vs `__next-route-announcer__`), lint/typecheck/build, audit Ponytails | semua hijau + laporan |

**Tidak berubah:** `src/components/ui/*`, hero, home-sections, footer,
section, product-card, cart-* (kecuali rotasi idempotency key di form
checkout), style-guide, `globals.css` (kecuali bila perlu), gambar
produk. Tidak ada redesign.

---

## 13. Risiko & Asumsi

| # | Risiko / Asumsi | Status |
|---|---|---|
| R1 | `EXPIRED` tidak otomatis di MVP | fungsi siap + tombol admin; cron tinggal `select cron.schedule(…)` tanpa perubahan arsitektur |
| R2 | File yatim saat RPC gagal pasca-upload Storage | kosmetik; pembersihan opsional |
| R3 | Token di path storage | bucket privat, token+UUID, tanpa listing, signed URL 60 detik |
| R4 | Tabel baru tak auto-expose (breaking 2026) | grant eksplisit 0010 + uji gate 4.2 |
| R5 | `proxy.ts` bisa dilewati | otorisasi final di layout admin + cek di tiap RPC |
| R6 | `total = subtotal` menghalangi ongkir | satu migrasi kecil saat fitur masuk |
| R7 | Smoke hardcode stok 42→41 | diperbaiki di 4.8 (baca stok awal → assert delta) |
| R8 | `revalidatePath` + Cache Components bisa menyajikan stok basi | uji di gate 4.4; `instant=false` dipertahankan |
| R9 | Rate limit belum ada | dicatat; Turnstile/limit per nomor HP pasca-MVP |
| R10 | `@supabase/supabase-js` transitif | dideklarasikan di 4.2 |
| R11 | Refresh setelah submit sukses → order duplikat unpaid (key baru) | `ponytail:` diterima MVP; mitigasi admin cancel/expire |
| R12 | Token order di URL | Referrer-Policy default Next; tak dikirim ke pihak ketiga |
| R13 | Data order tak pernah dihapus (riwayat) | ratusan order/kegiatan — tidak masalah |
| A1 | Satu proyek dev untuk implementasi; prod dibuat terpisah | sesuai D9 |
| A2 | Mata uang IDR, harga integer | — |
| A3 | ≤5 admin, akun manual via Dashboard | — |
| A4 | Batas bayar 24 jam (default kolom; re-arm per rejection) | bisa per-order bila perlu |
| A5 | Max 9.999 order/hari (4 digit) | sesuai skala kegiatan kampus |
| A6 | Runtime `next dev`/`next start` tunggal; tanpa Edge Function | — |
| A7 | Tanpa service role; semua istimewa via definer + grant eksplisit | — |

---

*Dokumen ini menutup FASE 4.1. Implementasi dimulai FASE 4.2 setelah
persetujuan pengguna.*
