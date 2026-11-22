-- 0006 — alur bukti pembayaran.
--
--   submit_payment_proof   dipanggil pelanggan (anon), tanpa login
--   admin_verify_payment   dipanggil admin (authenticated + is_admin)
--
-- Keduanya mengembalikan jsonb {ok, code} — bukan exception — agar Server
-- Action bisa memetakan kode ke pesan UI tanpa menerjemahkan teks error
-- Postgres.

create or replace function public.submit_payment_proof(
  p_order_number text,
  p_access_token text,
  p_storage_path text,
  p_mime_type    text,
  p_size_bytes   integer
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  -- 1. Token = satu-satunya kunci akses pelanggan.
  if not private.order_token_valid(p_order_number, p_access_token) then
    return jsonb_build_object('ok', false, 'code', 'INVALID_TOKEN');
  end if;

  -- 2. Path harus milik order ini. Tanpa cek ini, pelanggan yang sah bisa
  --    menempelkan path milik order lain ke ordernya sendiri.
  if p_storage_path is null
     or p_storage_path not like p_order_number || '/' || p_access_token || '/%'
     or position('/' in substring(p_storage_path from
          char_length(p_order_number || '/' || p_access_token || '/') + 1)) > 0
  then
    return jsonb_build_object('ok', false, 'code', 'INVALID_PATH');
  end if;

  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_FILE_TYPE');
  end if;

  if p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 5242880 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_FILE_SIZE');
  end if;

  -- 3. Kunci order: state check dan perubahan status harus satu transaksi.
  select * into v_order
  from public.orders
  where order_number = p_order_number
  for update;

  if v_order.order_status = 'EXPIRED'
     or v_order.order_status = 'CANCELLED'
     or v_order.payment_status = 'PAID'
     or v_order.payment_status = 'WAITING_VERIFICATION'
  then
    return jsonb_build_object('ok', false, 'code', 'INVALID_STATE');
  end if;

  -- 4. Riwayat bukti append-only; hanya boleh ada satu yang PENDING.
  insert into public.payment_proofs (order_id, storage_path, mime_type, size_bytes)
  values (v_order.id, p_storage_path, p_mime_type, p_size_bytes);

  update public.orders
     set payment_status = 'WAITING_VERIFICATION',
         updated_at = now()
   where id = v_order.id;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.submit_payment_proof(text, text, text, text, integer) from public;
grant  execute on function public.submit_payment_proof(text, text, text, text, integer)
  to anon, authenticated;


create or replace function public.admin_verify_payment(
  p_order_id uuid,
  p_approve  boolean,
  p_note     text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order  public.orders%rowtype;
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_reviewed integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- Idempoten-aman: klik dua kali / order sudah diproses = no-op.
  if v_order.payment_status <> 'WAITING_VERIFICATION' then
    return jsonb_build_object('ok', false, 'code', 'INVALID_STATE');
  end if;

  if p_approve then
    update public.payment_proofs
       set status = 'ACCEPTED', reviewed_at = now(), reviewed_by = (select auth.uid())
     where order_id = p_order_id and status = 'PENDING';

    get diagnostics v_reviewed = row_count;
    if v_reviewed <> 1 then
      -- WAITING_VERIFICATION tanpa bukti PENDING = data tidak konsisten.
      raise exception 'admin_verify_payment: bukti PENDING tidak ditemukan untuk order %',
        p_order_id using errcode = '55000';
    end if;

    -- Satu UPDATE: payment_status dan order_status berubah bersama supaya
    -- CHECK orders_paid_final_states tidak pernah melihat keadaan antara.
    update public.orders
       set payment_status = 'PAID',
           order_status   = 'CONFIRMED',
           verified_at    = now(),
           verified_by    = (select auth.uid()),
           admin_note     = coalesce(v_note, admin_note),
           updated_at     = now()
     where id = p_order_id;

    return jsonb_build_object('ok', true, 'order_status', 'CONFIRMED');
  end if;

  -- Penolakan WAJIB beralasan — pelanggan perlu tahu apa yang harus diperbaiki.
  if v_note is null or char_length(v_note) < 3 then
    return jsonb_build_object('ok', false, 'code', 'REASON_REQUIRED');
  end if;

  update public.payment_proofs
     set status = 'REJECTED',
         rejection_reason = v_note,
         reviewed_at = now(),
         reviewed_by = (select auth.uid())
   where order_id = p_order_id and status = 'PENDING';

  get diagnostics v_reviewed = row_count;
  if v_reviewed <> 1 then
    raise exception 'admin_verify_payment: bukti PENDING tidak ditemukan untuk order %',
      p_order_id using errcode = '55000';
  end if;

  -- Deadline upload ulang dihitung dari penolakan, bukan dari order dibuat.
  -- Tanpa re-arm ini, order yang ditolak pada jam ke-23 punya sisa 1 jam.
  update public.orders
     set payment_status = 'REJECTED',
         admin_note     = v_note,
         payment_due_at = now() + interval '24 hours',
         updated_at     = now()
   where id = p_order_id;

  return jsonb_build_object('ok', true, 'order_status', v_order.order_status);
end;
$$;

revoke execute on function public.admin_verify_payment(uuid, boolean, text) from public, anon;
grant  execute on function public.admin_verify_payment(uuid, boolean, text) to authenticated;
