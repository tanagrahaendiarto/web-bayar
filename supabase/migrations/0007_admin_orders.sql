-- 0007 — operasi admin atas status pesanan.
--
--   admin_set_order_status  maju satu langkah: CONFIRMED → PROCESSING → COMPLETED
--   admin_cancel_order      batal + restock (idempoten) + refund manual terpisah
--   expire_unpaid_orders    order PENDING yang lewat deadline → EXPIRED + restock
--
-- Ketiganya satu transaksi per panggilan. Restock dijaga `stock_restored_at`
-- sehingga PALLING BANYAK SEKALI terjadi, dari jalur mana pun.

create or replace function public.admin_set_order_status(
  p_order_id uuid,
  p_status   text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_status not in ('PROCESSING', 'COMPLETED') then
    return jsonb_build_object('ok', false, 'code', 'INVALID_STATE');
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
  end if;

  -- Hanya maju satu langkah, hanya setelah lunas.
  if v_order.payment_status <> 'PAID'
     or (v_order.order_status = 'CONFIRMED' and p_status <> 'PROCESSING')
     or (v_order.order_status = 'PROCESSING' and p_status <> 'COMPLETED')
  then
    return jsonb_build_object('ok', false, 'code', 'INVALID_STATE');
  end if;

  update public.orders
     set order_status = p_status, updated_at = now()
   where id = p_order_id;

  return jsonb_build_object('ok', true, 'order_status', p_status);
end;
$$;

revoke execute on function public.admin_set_order_status(uuid, text) from public, anon;
grant  execute on function public.admin_set_order_status(uuid, text) to authenticated;


create or replace function public.admin_cancel_order(
  p_order_id uuid,
  p_reason   text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_order  public.orders%rowtype;
  v_updated integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 3 then
    return jsonb_build_object('ok', false, 'code', 'REASON_REQUIRED');
  end if;

  -- ── Guard tunggal ───────────────────────────────────────────────────────
  -- Kondisi `stock_restored_at is null` + baris terkunci = restock maksimal
  -- sekali, walau dua admin menekan tombol bersamaan.
  update public.orders
     set order_status = 'CANCELLED',
         -- Order WAITING_VERIFICATION harus turun ke REJECTED, karena CHECK
         -- orders_waiting_pending melarang pasangan itu pada order CANCELLED.
         payment_status = case
           when payment_status = 'WAITING_VERIFICATION' then 'REJECTED'
           else payment_status
         end,
         admin_note        = v_reason,
         stock_restored_at = now(),
         updated_at        = now()
   where id = p_order_id
     and order_status in ('PENDING', 'CONFIRMED')
     and stock_restored_at is null;

  get diagnostics v_updated = row_count;

  if v_updated = 0 then
    -- Bedakan "tidak ada" dari "tidak boleh dibatalkan", tanpa menulis apa pun.
    select * into v_order from public.orders where id = p_order_id;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'NOT_FOUND');
    end if;
    if v_order.order_status in ('CANCELLED', 'EXPIRED') then
      return jsonb_build_object('ok', false, 'code', 'NO_CHANGE',
        'order_status', v_order.order_status);
    end if;
    return jsonb_build_object('ok', false, 'code', 'INVALID_STATE',
      'order_status', v_order.order_status);
  end if;

  -- Bukti yang masih menunggu ikut ditutup, supaya tidak ada antrean yatim.
  update public.payment_proofs
     set status = 'REJECTED',
         rejection_reason = left('Pesanan dibatalkan: ' || v_reason, 500),
         reviewed_at = now(),
         reviewed_by = (select auth.uid())
   where order_id = p_order_id
     and status = 'PENDING';

  -- Restock: hanya setelah guard di atas berhasil (row_count = 1).
  update public.products p
     set stock = p.stock + oi.quantity, updated_at = now()
    from public.order_items oi
   where oi.order_id = p_order_id
     and oi.product_id = p.id;

  return jsonb_build_object('ok', true, 'order_status', 'CANCELLED');
end;
$$;

revoke execute on function public.admin_cancel_order(uuid, text) from public, anon;
grant  execute on function public.admin_cancel_order(uuid, text) to authenticated;


create or replace function public.expire_unpaid_orders()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids   uuid[];
  v_count integer;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- Kumpulkan target lebih dulu. FOR UPDATE: dua admin menekan tombol
  -- bersamaan tidak memproses order yang sama dua kali.
  select coalesce(array_agg(id), '{}')
  into v_ids
  from (
    select id
    from public.orders
    where order_status = 'PENDING'
      and payment_status in ('UNPAID', 'REJECTED')
      and payment_due_at < now()
      and stock_restored_at is null
    for update
  ) as t;

  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 then
    return jsonb_build_object('ok', true, 'expired', 0);
  end if;

  -- Semua baris sudah terkunci di atas, jadi UPDATE ini tidak bisa balapan.
  -- WAITING_VERIFICATION sengaja tidak ikut: uang yang sedang diperiksa
  -- tidak boleh dibatalkan mesin, dan CHECK orders_expired_unpaid
  -- melarangnya secara struktural.
  update public.orders
     set order_status = 'EXPIRED',
         stock_restored_at = now(),
         updated_at = now()
   where id = any (v_ids);

  -- Restock sekali untuk seluruh batch.
  update public.products p
     set stock = p.stock + oi.quantity, updated_at = now()
    from public.order_items oi
   where oi.order_id = any (v_ids)
     and oi.product_id = p.id;

  return jsonb_build_object('ok', true, 'expired', v_count);
end;
$$;

revoke execute on function public.expire_unpaid_orders() from public, anon;
grant  execute on function public.expire_unpaid_orders() to authenticated;
