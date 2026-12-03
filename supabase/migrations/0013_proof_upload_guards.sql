-- Batasi upload bukti sebelum file masuk Storage; RPC tetap memutuskan status
-- akhir di bawah lock order. File yang terunggah sebelum status berubah masih
-- bisa menjadi orphan karena Storage dan Postgres bukan satu transaksi.

create or replace function private.order_proof_upload_allowed(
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
      and order_status = 'PENDING'
      and payment_status in ('UNPAID', 'REJECTED')
      and payment_due_at > now()
  );
$$;

revoke execute on function private.order_proof_upload_allowed(text, text) from public;
grant execute on function private.order_proof_upload_allowed(text, text)
  to anon, authenticated;

do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage.objects belum ada — policy bukti pembayaran dilewati';
    return;
  end if;

  -- ALTER mempertahankan policy SELECT dan akses admin; hanya INSERT pelanggan
  -- yang dipersempit. 0011 bisa diulang lokal sebelum migrasi ini.
  alter policy proofs_insert_owner on storage.objects
    with check (
      bucket_id = 'payment-proofs'
      and (storage.foldername(name))[1] ~ '^ORD-[0-9]{8}-[0-9]{4}$'
      and (storage.foldername(name))[2] ~ '^[0-9a-f]{32}$'
      and private.order_proof_upload_allowed(
            (storage.foldername(name))[1],
            (storage.foldername(name))[2])
    );
end $$;

-- Tenggat wajib diperiksa di RPC, bukan hanya oleh job expiration atau RLS.
-- Ulangi fungsi agar validasi berada di transaksi yang mengunci baris order.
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

  if v_order.order_status <> 'PENDING'
     or v_order.payment_status not in ('UNPAID', 'REJECTED')
     or v_order.payment_due_at <= now()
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
grant execute on function public.submit_payment_proof(text, text, text, text, integer)
  to anon, authenticated;
