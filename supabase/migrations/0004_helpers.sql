-- 0004 — helper di skema `private`.
--
-- Aturan untuk SEMUA fungsi di sini:
--   * SECURITY DEFINER  → bisa membaca tabel yang RLS-nya menutup role pemanggil.
--   * SET search_path = '' + nama tabel selalu fully-qualified → tidak bisa
--     dibajak lewat search_path pemanggil.
--   * GRANT EXECUTE eksplisit per fungsi. Default PostgreSQL adalah EXECUTE
--     untuk PUBLIC, jadi setiap fungsi di sini WAJIB di-revoke dulu.

-- Apakah pengguna yang sedang login terdaftar sebagai admin?
-- Dipakai di policy RLS dan di awal setiap RPC admin. Dibungkus `select`
-- di pemanggil agar Postgres mengevaluasinya sekali, bukan per baris.
create or replace function private.is_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;

-- Validasi (nomor order, token) untuk PELANGGAN TANPA LOGIN.
-- Ini pengganti RLS untuk pelanggan: token 32 hex adalah rahasianya, dan
-- nomor order saja tidak pernah cukup untuk membuka data.
--
-- WAJIB bisa dieksekusi `anon`: policy pada storage.objects dievaluasi
-- sebagai role pemanggil, yaitu `anon` saat pelanggan mengunggah bukti.
create or replace function private.order_token_valid(
  p_order_number text,
  p_access_token text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders
    where order_number = p_order_number
      and access_token = p_access_token
  );
$$;

-- Nomor order berikutnya untuk hari ini (WIB).
-- Satu statement upsert = satu operasi atom; dua pemanggil paralel tidak
-- bisa mendapat nomor yang sama walau tanpa aplikasi mengunci apa pun.
create or replace function private.next_order_number() returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_seq integer;
begin
  insert into public.order_number_counters as c (day, last_value)
  values (v_day, 1)
  on conflict (day) do update set last_value = c.last_value + 1
  returning c.last_value into v_seq;

  return 'ORD-' || to_char(v_day, 'YYYYMMDD') || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

-- Bentuk kanonik keranjang → bahan fingerprint idempotensi.
--   masukan : [{"product_id":"<uuid>","quantity":2}, …]  (1–50 baris)
--   keluaran: [["<uuid>",5], …]  — digabung per produk, diurut, deterministik
--   masukan tidak sah → NULL (pemanggil membalas INVALID_ITEMS)
--
-- Sengaja TIDAK memeriksa apakah produknya ada atau stoknya cukup: itu tugas
-- place_order (butuh mengunci baris). Fingerprint harus murni fungsi dari
-- isi keranjang, bukan dari keadaan database saat itu.
create or replace function private.canonical_items(p_items jsonb) returns jsonb
language plpgsql
immutable
security definer
set search_path = ''
as $$
declare
  v_out jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return null;
  end if;

  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    return null;
  end if;

  -- Bentuk tiap elemen: object dengan tepat dua kunci, tipe benar, jumlah 1–99.
  if exists (
    select 1
    from jsonb_array_elements(p_items) as e
    where jsonb_typeof(e) <> 'object'
       or (select count(*) from jsonb_object_keys(e)) <> 2
       or jsonb_typeof(e -> 'product_id') <> 'string'
       or jsonb_typeof(e -> 'quantity') <> 'number'
       or (e ->> 'product_id') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
       or (e ->> 'quantity') !~ '^[1-9][0-9]?$'
  ) then
    return null;
  end if;

  -- Gabung baris berproduk sama, lalu cek batas setelah penggabungan
  -- (99 dari 60+39 sah, tapi 99+1 tidak).
  select jsonb_agg(jsonb_build_array(t.product_id, t.quantity) order by t.product_id)
  into v_out
  from (
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::integer) as quantity
    from jsonb_array_elements(p_items) as e
    group by 1
  ) as t
  where t.quantity <= 99;

  -- jumlah baris hasil harus tetap sama: kalau berkurang, ada yang > 99.
  if v_out is null
     or jsonb_array_length(v_out) <> (
       select count(distinct e ->> 'product_id')
       from jsonb_array_elements(p_items) as e
     )
  then
    return null;
  end if;

  return v_out;
end;
$$;

-- ── Hak eksekusi ───────────────────────────────────────────────────────────
-- is_admin: hanya untuk sesi admin yang login.
revoke execute on function private.is_admin() from public, anon, authenticated;
grant  execute on function private.is_admin() to authenticated;

-- order_token_valid: anon WAJIB (policy storage dievaluasi sebagai anon).
revoke execute on function private.order_token_valid(text, text) from public;
grant  execute on function private.order_token_valid(text, text) to anon, authenticated;

-- Hanya boleh dipanggil dari dalam fungsi definer lain (place_order).
revoke execute on function private.next_order_number() from public, anon, authenticated;
revoke execute on function private.canonical_items(jsonb) from public, anon, authenticated;
