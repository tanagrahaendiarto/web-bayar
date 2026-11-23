-- 0008 — get_order(): satu-satunya jalur pelanggan membaca data pesanan.
--
-- Mengapa RPC, bukan RLS + select langsung?
--   Pelanggan tidak punya akun, jadi tidak ada `auth.uid()` yang bisa dipakai
--   policy untuk menyaring. Satu-satunya kredensial adalah token. RPC
--   definer ini memvalidasi token, lalu mengembalikan SATU pesanan milik
--   token itu — pelanggan tidak pernah bisa menyusun query sendiri.
--
-- Perilaku saat gagal: mengembalikan NULL, bukan pesan berbeda. Token salah,
-- nomor order tidak ada, dan order yang sudah kedaluwarsa menghasilkan
-- jawaban yang tidak bisa dibedakan — supaya keberadaan order tidak bocor.

create or replace function public.get_order(
  p_order_number text,
  p_access_token text
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
  v_proof jsonb;
begin
  select * into v_order
  from public.orders
  where order_number = p_order_number
    and access_token = p_access_token;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', oi.id,
           'order_id', oi.order_id,
           'product_id', oi.product_id,
           'product_name', oi.product_name,
           'product_price', oi.product_price,
           'quantity', oi.quantity,
           'subtotal', oi.subtotal
         ) order by oi.product_name, oi.id), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  -- Bukti TERBARU saja. Pelanggan cukup tahu status terkini dan alasan
  -- penolakannya; riwayat lengkapnya untuk admin.
  select jsonb_build_object(
           'storage_path', pp.storage_path,
           'status', pp.status,
           'rejection_reason', pp.rejection_reason,
           'created_at', pp.created_at)
  into v_proof
  from public.payment_proofs pp
  where pp.order_id = v_order.id
  order by pp.created_at desc
  limit 1;

  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'access_token', v_order.access_token,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'customer_address', v_order.customer_address,
    'customer_note', v_order.customer_note,
    'delivery_method', v_order.delivery_method,
    'subtotal', v_order.subtotal,
    'total', v_order.total,
    'payment_status', v_order.payment_status,
    'order_status', v_order.order_status,
    'payment_due_at', v_order.payment_due_at,
    'stock_restored_at', v_order.stock_restored_at,
    'admin_note', v_order.admin_note,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at,
    'items', v_items,
    'latest_proof', v_proof);
end;
$$;

revoke execute on function public.get_order(text, text) from public;
grant  execute on function public.get_order(text, text) to anon, authenticated;
