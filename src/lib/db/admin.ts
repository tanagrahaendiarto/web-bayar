import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";
import type { DeliveryMethod, OrderStatus, PaymentStatus } from "@/types";

/*
  Query admin. Semua SELECT memakai sesi pengguna (cookie), jadi RLS
  `*_admin_read` yang menyaring: bukan admin → nol baris, bukan error.
  Tidak ada service role — sama seperti katalog & pesanan pelanggan.
*/

export type AdminOrderSummary = {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  total: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentDueAt: string;
  createdAt: string;
  stockRestoredAt: string | null;
  /** PENDING + lewat deadline: kandidat tombol "Proses order kedaluwarsa". */
  isOverdue: boolean;
};

export type AdminProof = {
  id: string;
  storagePath: string;
  status: string;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type AdminOrderDetail = AdminOrderSummary & {
  customerAddress: string | null;
  customerNote: string | null;
  deliveryMethod: DeliveryMethod;
  subtotal: number;
  adminNote: string | null;
  verifiedAt: string | null;
  updatedAt: string;
  items: {
    id: string;
    productName: string;
    productPrice: number;
    quantity: number;
    subtotal: number;
  }[];
  proofs: AdminProof[];
};

export type AdminStats = {
  waitingVerification: number;
  waitingOver48h: number;
  unpaidPending: number;
  overdue: number;
};

type SummaryRow = Pick<
  Tables<"orders">,
  | "id"
  | "order_number"
  | "customer_name"
  | "customer_phone"
  | "total"
  | "payment_status"
  | "order_status"
  | "payment_due_at"
  | "created_at"
  | "stock_restored_at"
>;

function toSummary(row: SummaryRow): AdminOrderSummary {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    total: row.total,
    paymentStatus: row.payment_status as PaymentStatus,
    orderStatus: row.order_status as OrderStatus,
    paymentDueAt: row.payment_due_at,
    createdAt: row.created_at,
    stockRestoredAt: row.stock_restored_at,
    isOverdue:
      row.order_status === "PENDING" &&
      new Date(row.payment_due_at).getTime() < Date.now(),
  };
}

/** Antrean tertua di atas: pesanan yang paling lama menunggu ditangani dulu. */
export async function listAdminOrders(): Promise<AdminOrderSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_phone, total, payment_status, order_status, payment_due_at, created_at, stock_restored_at",
    )
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) {
    console.error("[admin] list orders:", error.message);
    return [];
  }
  return (data ?? []).map(toSummary);
}

export async function getAdminStats(): Promise<AdminStats> {
  const supabase = await createClient();
  const over48h = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const now = new Date().toISOString();

  const [waiting, slow, unpaid, overdue] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "WAITING_VERIFICATION"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "WAITING_VERIFICATION")
      .lt("created_at", over48h),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("order_status", "PENDING")
      .in("payment_status", ["UNPAID", "REJECTED"]),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("order_status", "PENDING")
      .in("payment_status", ["UNPAID", "REJECTED"])
      .lt("payment_due_at", now),
  ]);

  for (const result of [waiting, slow, unpaid, overdue]) {
    if (result.error) console.error("[admin] stats:", result.error.message);
  }

  return {
    waitingVerification: waiting.count ?? 0,
    waitingOver48h: slow.count ?? 0,
    unpaidPending: unpaid.count ?? 0,
    overdue: overdue.count ?? 0,
  };
}

/**
 * Signed URL 60 detik (docs §8.3) untuk satu bukti, dibuat dengan sesi admin.
 * Bucket privat → tidak ada URL publik; signed URL hanya hidup sesaat.
 * Dipanggil per-bukti dari halaman detail supaya setiap admin membuka panel
 * bukti selalu dapat URL yang masih valid.
 *
 * storage-api down (lokal dev) → galat ditelan, return null; pemanggil
 * menampilkan path mentah sebagai fallback (cukup untuk audit).
 */
export async function getAdminProofUrl(
  storagePath: string,
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("payment-proofs")
    .createSignedUrl(storagePath, 60);

  if (error || !data?.signedUrl) {
    // Jangan gagal seluruh halaman detail hanya karena storage-api lokal
    // sedang down. Path-nya tetap tampil di panel; gambar-nya tidak.
    if (error) console.error("[admin] signed url:", error.message);
    return null;
  }
  return data.signedUrl;
}

export async function getAdminOrder(id: string): Promise<AdminOrderDetail | null> {
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("[admin] order:", error.message);
    return null;
  }
  if (!order) return null;

  const [itemsResult, proofsResult] = await Promise.all([
    supabase
      .from("order_items")
      .select("id, product_name, product_price, quantity, subtotal")
      .eq("order_id", id)
      .order("product_name"),
    supabase
      .from("payment_proofs")
      .select("id, storage_path, status, rejection_reason, created_at, reviewed_at")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (itemsResult.error) console.error("[admin] items:", itemsResult.error.message);
  if (proofsResult.error) console.error("[admin] proofs:", proofsResult.error.message);

  return {
    ...toSummary(order),
    customerAddress: order.customer_address,
    customerNote: order.customer_note,
    deliveryMethod: order.delivery_method as DeliveryMethod,
    subtotal: order.subtotal,
    adminNote: order.admin_note,
    verifiedAt: order.verified_at,
    updatedAt: order.updated_at,
    items: (itemsResult.data ?? []).map((item) => ({
      id: item.id,
      productName: item.product_name,
      productPrice: item.product_price,
      quantity: item.quantity,
      subtotal: item.subtotal ?? item.product_price * item.quantity,
    })),
    proofs: (proofsResult.data ?? []).map((proof) => ({
      id: proof.id,
      storagePath: proof.storage_path,
      status: proof.status,
      rejectionReason: proof.rejection_reason,
      createdAt: proof.created_at,
      reviewedAt: proof.reviewed_at,
    })),
  };
}
