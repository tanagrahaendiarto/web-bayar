import type { DeliveryMethod, Order, OrderItem } from "@/types";
import { mockProducts } from "./mock-data";

/*
  REPOSITORY PESANAN (mock, in-memory).
  ---------------------------------------------------------------
  Meniru perilaku yang nanti dijalankan fungsi Postgres `place_order`
  di FASE 4:
  1. harga & total dihitung ulang dari data server (bukan dari browser),
  2. stok dicek & dikurangi dalam satu operasi,
  3. order + item disimpan dengan snapshot nama & harga.

  Batasan mock (jujur): data hilang saat dev server restart, dan belum
  atomic terhadap request bersamaan. FASE 4 mengganti seluruh file ini
  dengan Supabase + RPC transaksional; komponen UI tidak berubah.
*/

export type CreateOrderInput = {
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

export type CreateOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: string; issues?: StockIssue[] };

/* Simpan di globalThis supaya hot-reload dev tidak menghapus data. */
type OrderStore = Map<string, Order>;
const globalStore = globalThis as unknown as {
  __wbOrders?: OrderStore;
  __wbOrderDay?: { day: string; value: number };
};
const orders = (globalStore.__wbOrders ??= new Map());

function todayKey() {
  // Tanggal WIB, bukan UTC: order malam hari tetap masuk tanggal yang benar.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replaceAll("-", "");
}

function nextOrderNumber() {
  const day = todayKey();
  const counter = (globalStore.__wbOrderDay ??= { day, value: 0 });
  if (counter.day !== day) {
    counter.day = day;
    counter.value = 0;
  }
  counter.value += 1;
  return `ORD-${day}-${String(counter.value).padStart(4, "0")}`;
}

function newToken() {
  return crypto.randomUUID().replaceAll("-", "");
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  if (input.items.length === 0) {
    return { ok: false, error: "Keranjang masih kosong." };
  }

  // 1. Gabungkan baris dengan produk sama (anti trik kirim dobel).
  const merged = new Map<string, number>();
  for (const line of input.items) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      return { ok: false, error: "Jumlah produk tidak valid." };
    }
    merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
  }

  // 2. Validasi produk & stok, hitung total dari harga server.
  const issues: StockIssue[] = [];
  const resolved: { product: (typeof mockProducts)[number]; quantity: number }[] = [];

  for (const [productId, quantity] of merged) {
    const product = mockProducts.find((p) => p.id === productId);
    if (!product || !product.isActive) {
      return {
        ok: false,
        error: "Ada produk di keranjang yang sudah tidak dijual. Hapus lalu coba lagi.",
      };
    }
    if (product.stock < quantity) {
      issues.push({
        productId,
        name: product.name,
        available: product.stock,
        requested: quantity,
      });
      continue;
    }
    resolved.push({ product, quantity });
  }

  if (issues.length > 0) {
    return {
      ok: false,
      error: "Stok beberapa produk tidak mencukupi. Sesuaikan jumlahnya.",
      issues,
    };
  }

  // 3. Susun order + item dengan snapshot.
  const now = new Date().toISOString();
  const orderId = crypto.randomUUID();
  const items: OrderItem[] = resolved.map(({ product, quantity }) => ({
    id: crypto.randomUUID(),
    orderId,
    productId: product.id,
    productName: product.name,
    productPrice: product.price,
    quantity,
    subtotal: product.price * quantity,
  }));
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);

  const order: Order = {
    id: orderId,
    orderNumber: nextOrderNumber(),
    accessToken: newToken(),
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerAddress: input.customerAddress?.trim() || null,
    customerNote: input.customerNote?.trim() || null,
    deliveryMethod: input.deliveryMethod,
    subtotal,
    total: subtotal,
    paymentStatus: "UNPAID",
    orderStatus: "PENDING",
    paymentProofUrl: null,
    paymentProofUploadedAt: null,
    adminNote: null,
    createdAt: now,
    updatedAt: now,
    items,
  };

  // 4. Simpan lalu kurangi stok (di Postgres ini satu transaksi).
  for (const { product, quantity } of resolved) {
    product.stock -= quantity;
  }
  orders.set(order.orderNumber, order);

  return { ok: true, order };
}

export async function getOrderByNumber(orderNumber: string): Promise<Order | null> {
  return orders.get(orderNumber.toUpperCase()) ?? null;
}

/**
 * Akses pelanggan WAJIB menyertakan token rahasia. Nomor order saja tidak
 * cukup. Pola ini sama dengan RPC track_order di FASE 4.
 */
export async function getOrderForCustomer(
  orderNumber: string,
  token: string,
): Promise<Order | null> {
  const order = await getOrderByNumber(orderNumber);
  if (!order || !token) return null;
  return order.accessToken === token ? order : null;
}

const ALLOWED_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

export type AttachProofResult = { ok: true } | { ok: false; error: string };

export async function attachPaymentProof(
  orderNumber: string,
  token: string,
  file: File,
): Promise<AttachProofResult> {
  const order = await getOrderForCustomer(orderNumber, token);
  if (!order) return { ok: false, error: "Pesanan tidak ditemukan." };

  if (order.paymentStatus === "PAID") {
    return { ok: false, error: "Pembayaran pesanan ini sudah lunas." };
  }
  if (order.paymentStatus === "WAITING_VERIFICATION") {
    return { ok: false, error: "Bukti pembayaran sedang diperiksa panitia." };
  }
  if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
    return { ok: false, error: "Format bukti harus JPG, PNG, atau WebP." };
  }
  if (file.size === 0) {
    return { ok: false, error: "File bukti pembayaran kosong." };
  }
  if (file.size > MAX_PROOF_BYTES) {
    return { ok: false, error: "Ukuran bukti maksimal 5 MB." };
  }

  // Mock: data URL disimpan di memori. FASE 5 mengunggah ke Supabase Storage
  // dan menyimpan path publiknya (bukan isi file) di kolom payment_proof_url.
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  order.paymentProofUrl = `data:${file.type};base64,${base64}`;
  order.paymentProofUploadedAt = new Date().toISOString();
  order.paymentStatus = "WAITING_VERIFICATION";
  order.updatedAt = order.paymentProofUploadedAt;

  return { ok: true };
}

export const PAYMENT_PROOF_TYPES = ALLOWED_PROOF_TYPES;
