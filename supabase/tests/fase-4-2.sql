-- Gate FASE 4.2 — assert-based, dijalankan scripts/db-checks.mjs.
-- Destruktif di DB lokal: order & bukti uji dibersihkan dulu.

\set ON_ERROR_STOP on

truncate public.payment_proofs, public.order_items, public.orders,
         public.order_number_counters restart identity cascade;
update public.products set stock = 42 where slug = 'kaos-karsa-2026';

DO $$
DECLARE
  n int;
  v jsonb;
  v_admin uuid := '11111111-1111-1111-1111-111111111111';
  v_key  uuid := '22222222-2222-2222-2222-222222222222';
  v_key2 uuid := '33333333-3333-3333-3333-333333333333';
  v_key3 uuid := '44444444-4444-4444-4444-444444444444';
  v_order public.orders%rowtype;
  v_text text;
  v_stock_before int;
  v_stock_after int;
  v_pid uuid;
  v_items jsonb;
BEGIN
  -- ── Seed ────────────────────────────────────────────────────────────────
  SELECT count(*) INTO n FROM public.categories;
  IF n <> 4 THEN RAISE EXCEPTION 'kategori harus 4, dapat %', n; END IF;
  SELECT count(*) INTO n FROM public.products;
  IF n <> 8 THEN RAISE EXCEPTION 'produk harus 8, dapat %', n; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.products WHERE slug='kaos-karsa-2026' AND price=95000 AND stock=42)
     OR NOT EXISTS (SELECT 1 FROM public.products WHERE slug='payung-lipat' AND price=75000 AND stock=9) THEN
    RAISE EXCEPTION 'seed harga/stok tidak sesuai mock-data';
  END IF;

  -- ── Struktur & keamanan ─────────────────────────────────────────────────
  SELECT count(*) INTO n FROM pg_constraint
   WHERE conrelid='public.orders'::regclass AND conname LIKE 'orders_%';
  IF n < 4 THEN RAISE EXCEPTION 'CHECK invarian orders kurang: %', n; END IF;

  SELECT count(*) INTO n FROM pg_class c JOIN pg_namespace ns ON ns.oid=c.relnamespace
   WHERE ns.nspname='public' AND c.relname IN
     ('categories','products','orders','order_items','payment_proofs','order_number_counters','admin_users')
     AND c.relrowsecurity;
  IF n <> 7 THEN RAISE EXCEPTION 'RLS harus aktif di 7 tabel, dapat %', n; END IF;

  IF has_table_privilege('anon','public.orders','SELECT')
     OR has_table_privilege('anon','public.payment_proofs','SELECT') THEN
    RAISE EXCEPTION 'anon tidak boleh membaca tabel orders/payment_proofs';
  END IF;
  IF NOT has_table_privilege('anon','public.products','SELECT') THEN
    RAISE EXCEPTION 'anon harus bisa membaca products';
  END IF;
  IF NOT has_function_privilege('anon','public.get_order(text,text)','EXECUTE')
     OR NOT has_function_privilege('anon','public.place_order(uuid,text,text,text,text,text,jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'RPC pelanggan tidak dieksekusi anon';
  END IF;
  IF has_function_privilege('anon','public.admin_verify_payment(uuid,boolean,text)','EXECUTE') THEN
    RAISE EXCEPTION 'anon tidak boleh eksekusi RPC admin';
  END IF;

  -- USAGE private WAJIB untuk anon/authenticated (policy storage memanggil
  -- helper di skema itu). Yang dibatasi adalah EXECUTE per fungsi.
  IF NOT has_schema_privilege('anon','private','USAGE')
     OR NOT has_schema_privilege('authenticated','private','USAGE') THEN
    RAISE EXCEPTION 'policy storage butuh USAGE schema private';
  END IF;
  IF has_function_privilege('public','private.is_admin()','EXECUTE')
     OR has_function_privilege('anon','private.is_admin()','EXECUTE')
     OR has_function_privilege('anon','private.next_order_number()','EXECUTE')
     OR has_function_privilege('anon','private.canonical_items(jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'grant helper private terlalu longgar';
  END IF;
  IF NOT has_function_privilege('anon','private.order_token_valid(text,text)','EXECUTE')
     OR NOT has_function_privilege('authenticated','private.order_token_valid(text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'order_token_valid wajib dieksekusi anon & authenticated';
  END IF;

  SELECT count(*) INTO n FROM storage.buckets WHERE id='payment-proofs' AND public = false;
  IF n <> 1 THEN RAISE EXCEPTION 'bucket payment-proofs harus ada & privat'; END IF;
  SELECT count(*) INTO n FROM pg_policy
   WHERE polrelid='storage.objects'::regclass AND polname LIKE 'proofs_%';
  IF n <> 3 THEN RAISE EXCEPTION 'policy storage harus 3, dapat %', n; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polrelid='storage.objects'::regclass AND polname='proofs_insert_owner'
      AND pg_get_expr(polwithcheck, polrelid) LIKE '%order_proof_upload_allowed%'
  ) THEN RAISE EXCEPTION 'policy upload harus memeriksa state dan tenggat'; END IF;
  IF NOT has_function_privilege('anon','private.order_proof_upload_allowed(text,text)','EXECUTE')
     OR has_function_privilege('public','private.order_proof_upload_allowed(text,text)','EXECUTE') THEN
    RAISE EXCEPTION 'grant helper upload bukti tidak aman'; END IF;

  -- ── Admin tiruan ────────────────────────────────────────────────────────
  INSERT INTO auth.users (id, email) VALUES (v_admin, 'admin@karsa.test') ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.admin_users (user_id, name) VALUES (v_admin, 'Admin Uji') ON CONFLICT DO NOTHING;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role','authenticated')::text, true);
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'is_admin() gagal dengan JWT tiruan'; END IF;

  -- ── place_order + idempotensi ───────────────────────────────────────────
  SELECT id INTO v_pid FROM public.products WHERE slug='kaos-karsa-2026';
  v_items := jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 2));

  v := public.place_order(v_key,'Rani Peserta','081234567890','pickup',NULL,NULL,v_items);
  IF (v->>'ok')::bool IS NOT TRUE THEN RAISE EXCEPTION 'place_order gagal: %', v; END IF;
  IF v->>'existing' <> 'false' THEN RAISE EXCEPTION 'order baru ditandai existing'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE order_number=v->>'order_number';
  IF v_order.total <> 190000 THEN RAISE EXCEPTION 'total salah: %', v_order.total; END IF;
  IF NOT private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order baru harus boleh upload bukti'; END IF;

  SELECT stock INTO v_stock_before FROM public.products WHERE id=v_pid;
  IF v_stock_before <> 40 THEN RAISE EXCEPTION 'stok tidak berkurang: %', v_stock_before; END IF;

  -- Retry key+payload sama → order lama, stok tidak berubah lagi.
  v := public.place_order(v_key,'Rani Peserta','081234567890','pickup',NULL,NULL,v_items);
  IF v->>'existing' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'retry tidak mengembalikan order lama: %', v; END IF;
  SELECT stock INTO v_stock_after FROM public.products WHERE id=v_pid;
  IF v_stock_after <> v_stock_before THEN RAISE EXCEPTION 'retry mengurangi stok dua kali'; END IF;

  -- Key sama, payload beda → ditolak.
  v := public.place_order(v_key,'Rani Peserta','081234567890','pickup',NULL,NULL,
         jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 3)));
  IF v->>'code' IS DISTINCT FROM 'IDEMPOTENCY_PAYLOAD_MISMATCH' THEN
    RAISE EXCEPTION 'mismatch tidak terdeteksi: %', v; END IF;

  -- Stok tidak cukup → tidak ada penulisan.
  v := public.place_order(v_key2,'Rani Peserta','081234567890','pickup',NULL,NULL,
         jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 99)));
  IF v->>'code' IS DISTINCT FROM 'STOCK_INSUFFICIENT' THEN
    RAISE EXCEPTION 'stok kurang tidak terdeteksi: %', v; END IF;
  IF EXISTS (SELECT 1 FROM public.orders WHERE idempotency_key=v_key2) THEN
    RAISE EXCEPTION 'key terpakai saat stok gagal'; END IF;

  -- ── Bukti + verifikasi admin ────────────────────────────────────────────
  UPDATE public.orders SET payment_due_at = now() - interval '1 second'
    WHERE id=v_order.id;
  IF private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order lewat tenggat tidak boleh upload ke Storage'; END IF;
  v := public.submit_payment_proof(v_order.order_number, v_order.access_token,
         v_order.order_number || '/' || v_order.access_token || '/' || gen_random_uuid() || '.jpg',
         'image/jpeg', 1024);
  IF v->>'code' IS DISTINCT FROM 'INVALID_STATE' THEN
    RAISE EXCEPTION 'RPC menerima bukti lewat tenggat: %', v; END IF;
  IF EXISTS (SELECT 1 FROM public.payment_proofs WHERE order_id=v_order.id)
     OR EXISTS (SELECT 1 FROM public.orders WHERE id=v_order.id AND payment_status <> 'UNPAID') THEN
    RAISE EXCEPTION 'RPC lewat tenggat mengubah bukti atau status'; END IF;
  UPDATE public.orders SET payment_due_at = now() + interval '24 hours'
    WHERE id=v_order.id;

  v := public.submit_payment_proof(v_order.order_number, v_order.access_token,
         v_order.order_number || '/' || v_order.access_token || '/' || gen_random_uuid() || '.jpg',
         'image/jpeg', 1024);
  IF (v->>'ok')::bool IS NOT TRUE THEN RAISE EXCEPTION 'submit proof gagal: %', v; END IF;
  SELECT payment_status INTO v_text FROM public.orders WHERE id=v_order.id;
  IF v_text <> 'WAITING_VERIFICATION' THEN RAISE EXCEPTION 'status proof salah'; END IF;
  IF private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order menunggu verifikasi tidak boleh upload lagi'; END IF;

  v := public.admin_verify_payment(v_order.id, false, 'Bukti tidak terbaca');
  IF (v->>'ok')::bool IS NOT TRUE THEN RAISE EXCEPTION 'reject gagal: %', v; END IF;
  IF NOT private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order ditolak harus boleh upload ulang'; END IF;
  v := public.submit_payment_proof(v_order.order_number, v_order.access_token,
         v_order.order_number || '/' || v_order.access_token || '/' || gen_random_uuid() || '.jpg',
         'image/jpeg', 1024);
  IF (v->>'ok')::bool IS NOT TRUE THEN RAISE EXCEPTION 'upload ulang gagal: %', v; END IF;
  v := public.admin_verify_payment(v_order.id, true, NULL);
  IF v->>'order_status' IS DISTINCT FROM 'CONFIRMED' THEN RAISE EXCEPTION 'approve gagal: %', v; END IF;
  IF private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order lunas tidak boleh upload lagi'; END IF;
  SELECT payment_status, order_status INTO v_order.payment_status, v_order.order_status
    FROM public.orders WHERE id=v_order.id;
  IF v_order.payment_status <> 'PAID' OR v_order.order_status <> 'CONFIRMED' THEN
    RAISE EXCEPTION 'status pasca-approve salah'; END IF;

  -- ── Cancel + restock idempotent ─────────────────────────────────────────
  v := public.admin_cancel_order(v_order.id, 'Pesanan dibatalkan uji');
  IF (v->>'ok')::bool IS NOT TRUE THEN RAISE EXCEPTION 'cancel gagal: %', v; END IF;
  SELECT stock INTO v_stock_after FROM public.products WHERE id=v_pid;
  IF v_stock_after <> 42 THEN RAISE EXCEPTION 'restock salah: %', v_stock_after; END IF;
  v := public.admin_cancel_order(v_order.id, 'Ulangi cancel');
  IF v->>'code' IS DISTINCT FROM 'NO_CHANGE' THEN RAISE EXCEPTION 'cancel kedua bukan NO_CHANGE: %', v; END IF;
  SELECT stock INTO v_stock_after FROM public.products WHERE id=v_pid;
  IF v_stock_after <> 42 THEN RAISE EXCEPTION 'restock terjadi dua kali'; END IF;

  -- ── Expiration ──────────────────────────────────────────────────────────
  v := public.place_order(v_key3,'Rani Peserta','081234567890','pickup',NULL,NULL,
         jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 1)));
  SELECT * INTO v_order FROM public.orders WHERE order_number=v->>'order_number';
  UPDATE public.orders SET payment_due_at = now() - interval '1 hour' WHERE id=v_order.id;
  v := public.expire_unpaid_orders();
  IF (v->>'expired')::int < 1 THEN RAISE EXCEPTION 'expire tidak memproses order: %', v; END IF;
  SELECT order_status, stock_restored_at INTO v_order.order_status, v_order.stock_restored_at
    FROM public.orders WHERE id=v_order.id;
  IF v_order.order_status <> 'EXPIRED' OR v_order.stock_restored_at IS NULL THEN
    RAISE EXCEPTION 'expire salah'; END IF;
  IF private.order_proof_upload_allowed(v_order.order_number, v_order.access_token) THEN
    RAISE EXCEPTION 'order expired tidak boleh upload lagi'; END IF;
  SELECT stock INTO v_stock_after FROM public.products WHERE id=v_pid;
  IF v_stock_after <> 42 THEN RAISE EXCEPTION 'restock expire salah: %', v_stock_after; END IF;

  RAISE NOTICE 'FASE 4.2 CHECKS: LULU';
END $$;
