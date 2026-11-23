import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { DeliveryMethod, Order, OrderItem } from "@/types";

/*
  REPOSITORY PESANAN (Supabase RPC).
  ---------------------------------------------------------------
  Semua operasi kritis lewat fungsi Postgres, bukan INSERT langsung:
  harga dihitung server, stok dikunci & dikurangi dalam transaksi yang
  sama, dan idempotency key mencegah order ganda.

  Bentuk `Order` sengaja tidak berubah supaya komponen UI tidak perlu
  tahu sumber datanya.
*/

export type CreateOrderInput = {
  /** UUID dari Server Action; key sama = retry, isi beda = ditolak. */
  idempotencyKey: string;
  customerName: string;
  customerPhone: string;
  deliveryMethod: DeliveryMethod;
  customerAddress?: string;
  customerNote?: string;
  items: { productId: string; quantity: number }[];
};

export type StockIssue = {
  productId: string;
  name: string;
  available: number;
  requested: number;
};

export type PlaceOrderCode =
  | "INVALID_ITEMS"
  | "INVALID_CUSTOMER"
  | "IDEMPOTENCY_PAYLOAD_MISMATCH"
  | "PRODUCT_UNAVAILABLE"
  | "STOCK_INSUFFICIENT";

export type CreateOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: string; code?: PlaceOrderCode; issues?: StockIssue[] };

type PlaceOrderRpc = {
  ok: boolean;
  code?: PlaceOrderCode;
  existing?: boolean;
  order_number?: string;
  access_token?: string;
  total?: number;
  issues?: {
    product_id: string;
    name: string | null;
    available: number;
    requested: number;
  }[];
};

type GetOrderRpc = {
  id: string;
  order_number: string;
  access_token: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string | null;
  customer_note: string | null;
  delivery_method: DeliveryMethod;
  subtotal: number;
  total: number;
  payment_status: Order["paymentStatus"];
  order_status: Order["orderStatus"];
  payment_due_at: string;
  stock_restored_at: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  items: {
    id: string;
    order_id: string;
    product_id: string;
    product_name: string;
    product_price: number;
    quantity: number;
    subtotal: number | null;
  }[];
  latest_proof: {
    storage_path: string;
    status: string;
    rejection_reason: string | null;
    created_at: string;
  } | null;
};

const CODE_MESSAGE: Record<PlaceOrderCode, string> = {
  INVALID_ITEMS:
    "Keranjang tidak valid. Kosongkan keranjang lalu tambahkan produk dari katalog terbaru.",
  INVALID_CUSTOMER: "Data pemesan belum valid. Periksa kembali isian form.",
  IDEMPOTENCY_PAYLOAD_MISMATCH:
    "Isi keranjang berubah sejak percobaan sebelumnya. Tekan “Buat pesanan” sekali lagi.",
  PRODUCT_UNAVAILABLE:
    "Ada produk di keranjang yang sudah tidak dijual. Hapus produk itu lalu coba lagi.",
  STOCK_INSUFFICIENT: "Stok beberapa produk tidak mencukupi. Sesuaikan jumlahnya.",
};

function mapOrder(row: GetOrderRpc): Order {
  const items: OrderItem[] = (row.items ?? []).map((item) => ({
    id: item.id,
    orderId: item.order_id,
    productId: item.product_id,
    productName: item.product_name,
    productPrice: item.product_price,
    quantity: item.quantity,
    subtotal: item.subtotal ?? item.product_price * item.quantity,
  }));

  return {
    id: row.id,
    orderNumber: row.order_number,
    accessToken: row.access_token,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    customerNote: row.customer_note,
    deliveryMethod: row.delivery_method,
    subtotal: row.subtotal,
    total: row.total,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    // Sengaja tetap null di halaman pelanggan: signed URL berumur 60 detik
    // dan dibuat per-request, bukan hasil query — hanya admin (yang melihat
    // bukti dalam sesi login) yang membuatnya lewat getAdminProofUrl.
    paymentProofUrl: null,
    paymentProofUploadedAt: row.latest_proof?.created_at ?? null,
    adminNote: row.admin_note,
    paymentDueAt: row.payment_due_at,
    stockRestoredAt: row.stock_restored_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  if (input.items.length === 0) {
    return { ok: false, error: "Keranjang masih kosong." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_idempotency_key: input.idempotencyKey,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_delivery_method: input.deliveryMethod,
    // Fungsi SQL menormalkan string kosong menjadi NULL.
    p_customer_address: input.customerAddress ?? "",
    p_customer_note: input.customerNote ?? "",
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    })),
  });

  if (error) {
    console.error("[orders] place_order:", error.message);
    return {
      ok: false,
      error: "Pesanan gagal dibuat karena gangguan server. Coba lagi sebentar.",
    };
  }

  const result = data as PlaceOrderRpc | null;
  if (!result?.ok) {
    const code = result?.code;
    return {
      ok: false,
      code,
      error: code ? CODE_MESSAGE[code] : "Pesanan gagal dibuat. Coba lagi.",
      issues: result?.issues?.map((issue) => ({
        productId: issue.product_id,
        name: issue.name ?? "Produk tidak tersedia",
        available: issue.available,
        requested: issue.requested,
      })),
    };
  }

  if (!result.order_number || !result.access_token) {
    return { ok: false, error: "Server tidak mengembalikan nomor pesanan." };
  }

  const order = await getOrderForCustomer(result.order_number, result.access_token);
  if (!order) {
    return {
      ok: false,
      error:
        "Pesanan sudah dibuat, tetapi gagal dibuka. Cek status lewat halaman Lacak.",
    };
  }

  return { ok: true, order };
}

/**
 * Akses pelanggan WAJIB menyertakan token rahasia. Nomor order saja tidak
 * cukup — RPC hanya mengembalikan data bila keduanya cocok.
 */
export async function getOrderForCustomer(
  orderNumber: string,
  token: string,
): Promise<Order | null> {
  if (!orderNumber || !token) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_order", {
    p_order_number: orderNumber.toUpperCase(),
    p_access_token: token,
  });

  if (error) {
    console.error("[orders] get_order:", error.message);
    return null;
  }
  return data ? mapOrder(data as GetOrderRpc) : null;
}

const ALLOWED_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export type AttachProofResult = { ok: true } | { ok: false; error: string };

// MIME → ekstensi nama file di bucket payment-proofs. Ekstensi hanya untuk
// kecocokan dengan allowed_mime_types bucket; sumber kebenaran tetap MIME.
const PROOF_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type SubmitProofCode =
  | "INVALID_TOKEN"
  | "INVALID_PATH"
  | "INVALID_FILE_TYPE"
  | "INVALID_FILE_SIZE"
  | "INVALID_STATE";

// Pesan UI per kode galat RPC. RPC sengaja mengembalikan kode, bukan teks
// Postgres, supaya repository bisa menerjemahkannya tanpa bocor detail.
const PROOF_ERROR_MESSAGE: Record<SubmitProofCode, string> = {
  INVALID_TOKEN:
    "Token pesanan tidak cocok. Buka halaman pembayaran dari tautan yang kamu terima setelah checkout.",
  INVALID_PATH: "Bukti ini tidak cocok dengan nomor pesanan. Coba unggah ulang.",
  INVALID_FILE_TYPE: "Format file harus JPG, PNG, atau WebP.",
  INVALID_FILE_SIZE: "Ukuran file di luar batasan (1–5 MB).",
  INVALID_STATE:
    "Status pesanan tidak memungkinkan upload saat ini — sudah diverifikasi, lewat tenggat, atau dibatalkan.",
};

/**
 * FASE 4.5 — unggah bukti pembayaran.
 *
 * Dua langkah, keduanya harus lolos agar bukti tercatat:
 *   1. file masuk bucket privat `payment-proofs` lewat API Storage
 *      (di-guard RLS storage: folder = nomor order + token, nama file = UUID
 *       acak → tidak bisa di-enumerasi orang lain);
 *   2. path-nya dicatat di `payment_proofs` lewat RPC `submit_payment_proof`
 *      yang memvalidasi token, path, MIME, ukuran, dan state order dalam
 *      satu transaksi Postgres.
 *
 * Jika storage-api down (lokal dev) langkah 1 gagal → pesan generik, tanpa
 * bocor detail. Jika langkah 2 gagal (mis. order sudah EXPIRED di antara
 * kedua panggilan) file ter-upload namun tidak tercatat: aman karena path
 * tidak bisa ditebak, dan pengguna tinggal mengulang dengan file baru.
 */
export async function attachPaymentProof(
  orderNumber: string,
  token: string,
  file: File,
): Promise<AttachProofResult> {
  const normalizedOrder = orderNumber.toUpperCase().trim();
  const normalizedToken = token.trim();

  if (!normalizedOrder || !normalizedToken || file.size === 0) {
    return { ok: false, error: "Data bukti pembayaran tidak lengkap." };
  }
  if (file.size > MAX_PROOF_BYTES) {
    return { ok: false, error: "Ukuran file maksimal 5 MB." };
  }
  const ext = PROOF_EXT[file.type];
  if (!ext) {
    return { ok: false, error: "Format file harus JPG, PNG, atau WebP." };
  }

  const supabase = await createClient();
  const storagePath = `${normalizedOrder}/${normalizedToken}/${randomUUID()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("payment-proofs")
    .upload(storagePath, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    // Jangan terjemahkan teks storage ke UI: detail bisa membocor kebijakan
    // RLS / topologi server. Pesan tetap generik, detail ke log server.
    console.error("[orders] upload bukti:", uploadError.message);
    return {
      ok: false,
      error: "Pengunggah bukti sedang bermasalah. Coba lagi sebentar.",
    };
  }

  const { data, error: submitError } = await supabase.rpc(
    "submit_payment_proof",
    {
      p_order_number: normalizedOrder,
      p_access_token: normalizedToken,
      p_storage_path: storagePath,
      p_mime_type: file.type,
      p_size_bytes: file.size,
    },
  );
  if (submitError) {
    console.error("[orders] submit_payment_proof:", submitError.message);
    return { ok: false, error: "Gagal mencatat bukti pembayaran. Coba lagi sebentar." };
  }

  const result = data as { ok?: boolean; code?: SubmitProofCode } | null;
  if (!result?.ok) {
    const code = result?.code;
    return {
      ok: false,
      error:
        code && PROOF_ERROR_MESSAGE[code]
          ? PROOF_ERROR_MESSAGE[code]
          : "Bukti pembayaran tidak terkirim. Coba lagi.",
    };
  }

  return { ok: true };
}

export const PAYMENT_PROOF_TYPES = ALLOWED_PROOF_TYPES;
