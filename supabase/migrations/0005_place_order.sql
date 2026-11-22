-- 0005 — place_order(): membuat pesanan dalam SATU transaksi.
--
-- Kontrak hasil (selalu jsonb, tidak pernah melempar error untuk kegagalan
-- yang bisa diduga — supaya Server Action mudah memetakannya):
--
--   {"ok":true,  "order_number":"…", "access_token":"…", "total":n, "existing":false}
--   {"ok":true,  "order_number":"…", "access_token":"…", "total":n, "existing":true}   ← retry
--   {"ok":false, "code":"INVALID_ITEMS"}
--   {"ok":false, "code":"INVALID_CUSTOMER"}
--   {"ok":false, "code":"IDEMPOTENCY_PAYLOAD_MISMATCH"}
--   {"ok":false, "code":"PRODUCT_UNAVAILABLE", "issues":[…]}
--   {"ok":false, "code":"STOCK_INSUFFICIENT",  "issues":[…]}
--
-- Jaminan yang dipegang fungsi ini:
--   1. Harga & total SELALU dari tabel products — angka dari browser diabaikan.
--   2. Stok dicek dan dikurangi dalam transaksi yang sama dengan insert order.
--   3. Baris produk dikunci FOR UPDATE dalam urutan id yang tetap → dua
--      checkout bersamaan tidak bisa oversell dan tidak bisa deadlock.
--   4. Key idempotensi sama + isi keranjang sama  → pesanan lama dikembalikan.
--      Key sama + isi berbeda                     → ditolak (nol penulisan).

create or replace function public.place_order(
  p_idempotency_key  uuid,
  p_customer_name    text,
  p_customer_phone   text,
  p_delivery_method  text,
  p_customer_address text,
  p_customer_note    text,
  p_items            jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_canon       jsonb;
  v_fingerprint text;
  v_existing    public.orders%rowtype;
  v_order       public.orders%rowtype;
  v_issues      jsonb;
  v_subtotal    integer;
  v_address     text := nullif(btrim(coalesce(p_customer_address, '')), '');
  v_note        text := nullif(btrim(coalesce(p_customer_note, '')), '');
  v_deducted    integer;
begin
  -- ── 0. Validasi bentuk masukan ───────────────────────────────────────────
  v_canon := private.canonical_items(p_items);
  if v_canon is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ITEMS');
  end if;

  v_fingerprint := encode(sha256(convert_to(v_canon::text, 'UTF8')), 'hex');

  if p_idempotency_key is null
     or btrim(coalesce(p_customer_name, '')) !~ '^.{2,80}$'
     or btrim(coalesce(p_customer_phone, '')) !~ '^\+?(62|0)8[1-9][0-9]{6,11}$'
     or p_delivery_method not in ('pickup', 'delivery')
     or (p_delivery_method = 'delivery' and char_length(coalesce(v_address, '')) < 10)
     or char_length(coalesce(v_address, '')) > 300
     or char_length(coalesce(v_note, '')) > 500
  then
    return jsonb_build_object('ok', false, 'code', 'INVALID_CUSTOMER');
  end if;

  -- ── 1. Idempotensi ───────────────────────────────────────────────────────
  select * into v_existing
  from public.orders
  where idempotency_key = p_idempotency_key;

  if found then
    if v_existing.payload_fingerprint = v_fingerprint then
      return jsonb_build_object(
        'ok', true, 'existing', true,
        'order_number', v_existing.order_number,
        'access_token', v_existing.access_token,
        'total', v_existing.total);
    end if;
    return jsonb_build_object('ok', false, 'code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');
  end if;

  -- ── 2. Produk: kunci bari dalam urutan id tetap ──────────────────────────
  -- Urutan tetap = bebas deadlock: dua transaksi selalu mengunci dalam
  -- urutan yang sama, sehingga tidak mungkin saling menunggu.
  perform 1
  from public.products
  where id in (
    select (value ->> 0)::uuid
    from jsonb_array_elements(v_canon) as value
  )
  order by id
  for update;

  -- Produk hilang / dinonaktifkan.
  select jsonb_agg(jsonb_build_object(
           'product_id', req.product_id,
           'name', null,
           'available', 0,
           'requested', req.quantity))
  into v_issues
  from (
    select (value ->> 0)::uuid as product_id, (value ->> 1)::integer as quantity
    from jsonb_array_elements(v_canon) as value
  ) as req
  left join public.products p on p.id = req.product_id and p.is_active
  where p.id is null;

  if v_issues is not null then
    return jsonb_build_object('ok', false, 'code', 'PRODUCT_UNAVAILABLE', 'issues', v_issues);
  end if;

  -- Stok kurang.
  select jsonb_agg(jsonb_build_object(
           'product_id', p.id,
           'name', p.name,
           'available', p.stock,
           'requested', req.quantity))
  into v_issues
  from (
    select (value ->> 0)::uuid as product_id, (value ->> 1)::integer as quantity
    from jsonb_array_elements(v_canon) as value
  ) as req
  join public.products p on p.id = req.product_id
  where p.stock < req.quantity;

  if v_issues is not null then
    return jsonb_build_object('ok', false, 'code', 'STOCK_INSUFFICIENT', 'issues', v_issues);
  end if;

  -- ── 3. Hitung total dari harga tabel (angka browser tidak dipakai) ───────
  select sum(p.price * req.quantity)
  into v_subtotal
  from (
    select (value ->> 0)::uuid as product_id, (value ->> 1)::integer as quantity
    from jsonb_array_elements(v_canon) as value
  ) as req
  join public.products p on p.id = req.product_id;

  -- ── 4. Insert order. Balapan key yang sama ditangani di sini ────────────
  -- `on conflict do nothing` + baca ulang lebih dipilih daripada blok
  -- `exception`, karena tidak perlu subtransaksi dan tidak mungkin salah
  -- menangkap unique_violation dari kolom lain (order_number/access_token).
  -- Kalau transaksi lain sedang memasukkan key yang sama, insert ini
  -- menunggu sampai transaksi itu selesai, lalu tidak melakukan apa-apa.
  insert into public.orders (
    order_number, access_token, idempotency_key, payload_fingerprint,
    customer_name, customer_phone, customer_address, customer_note,
    delivery_method, subtotal, total
  ) values (
    private.next_order_number(),
    encode(extensions.gen_random_bytes(16), 'hex'),
    p_idempotency_key, v_fingerprint,
    btrim(p_customer_name), btrim(p_customer_phone), v_address, v_note,
    p_delivery_method, v_subtotal, v_subtotal
  )
  on conflict (idempotency_key) do nothing
  returning * into v_order;

  if v_order.id is null then
    -- Key sudah dipakai transaksi lain yang menang balapan. Setelah
    -- pernyataan ini, snapshot READ COMMITTED sudah memuat baris pemenang.
    select * into v_existing
    from public.orders
    where idempotency_key = p_idempotency_key;

    if found and v_existing.payload_fingerprint = v_fingerprint then
      return jsonb_build_object(
        'ok', true, 'existing', true,
        'order_number', v_existing.order_number,
        'access_token', v_existing.access_token,
        'total', v_existing.total);
    end if;
    return jsonb_build_object('ok', false, 'code', 'IDEMPOTENCY_PAYLOAD_MISMATCH');
  end if;

  -- ── 5. Insert item (snapshot nama & harga) ──────────────────────────────
  insert into public.order_items (
    order_id, product_id, product_name, product_price, quantity
  )
  select v_order.id, p.id, p.name, p.price, req.quantity
  from (
    select (value ->> 0)::uuid as product_id, (value ->> 1)::integer as quantity
    from jsonb_array_elements(v_canon) as value
  ) as req
  join public.products p on p.id = req.product_id;

  -- ── 6. Kurangi stok ─────────────────────────────────────────────────────
  -- Syarat `stock >= quantity` diulang di sini walau sudah dicek di langkah 2:
  -- baris terkunci, jadi ini murni jaring pengaman. Kalau sampai 0 baris
  -- terpengaruh, ada bug di atas — lebih baik gagal total daripada stok minus.
  update public.products p
     set stock = p.stock - req.quantity,
         updated_at = now()
  from (
    select (value ->> 0)::uuid as product_id, (value ->> 1)::integer as quantity
    from jsonb_array_elements(v_canon) as value
  ) as req
  where p.id = req.product_id
    and p.stock >= req.quantity;

  get diagnostics v_deducted = row_count;
  if v_deducted <> jsonb_array_length(v_canon) then
    raise exception 'place_order: stok gagal dikurangi (% dari % baris)',
      v_deducted, jsonb_array_length(v_canon)
      using errcode = '55000';
  end if;

  return jsonb_build_object(
    'ok', true, 'existing', false,
    'order_number', v_order.order_number,
    'access_token', v_order.access_token,
    'total', v_order.total);
end;
$$;

revoke execute on function public.place_order(uuid, text, text, text, text, text, jsonb) from public;
grant  execute on function public.place_order(uuid, text, text, text, text, text, jsonb)
  to anon, authenticated;
