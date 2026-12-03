"use server";

import { revalidatePath } from "next/cache";
import { createOrder, type StockIssue } from "@/lib/db/orders";
import {
  checkoutItemsSchema,
  checkoutSchema,
  toFieldErrors,
} from "@/lib/validators/order";
import type { CartItem } from "@/types";

type CheckoutFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  issues?: StockIssue[];
  /**
   * UUID idempotensi. Dipertahankan saat retry supaya order tidak dobel;
   * diganti hanya kalau isi keranjang berubah (server menolak key lama).
   */
  idempotencyKey?: string;
  /**
   * Isian form yang dikirim user. Form memakainya sebagai defaultValue
   * agar browser me-reset field ke isian terakhir (bukan kosong) setelah
   * submit gagal — tanpa ini, field required jadi kosong dan submit
   * berikutnya diam-diam diblok constraint validation.
   */
  values?: {
    customerName: string;
    customerPhone: string;
    deliveryMethod: string;
    customerAddress: string;
    customerNote: string;
  };
};

export type CheckoutState =
  | CheckoutFormState
  | {
      status: "success";
      paymentHref: string;
      orderedItems: Pick<CartItem, "productId" | "quantity">[];
    };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function submitCheckout(formData: FormData): Promise<CheckoutState> {
  // Key dari form (retry) atau baru (percobaan pertama). Key yang sama
  // membuat `place_order` mengembalikan order lama, bukan membuat order dobel.
  const providedKey = String(formData.get("idempotencyKey") ?? "");
  const idempotencyKey = UUID_RE.test(providedKey)
    ? providedKey
    : crypto.randomUUID();

  // Isian form sekali baca; dipakai baik untuk validasi maupun untuk
  // mengembalikan nilai ke form setelah submit gagal.
  const values = {
    customerName: String(formData.get("customerName") ?? ""),
    customerPhone: String(formData.get("customerPhone") ?? ""),
    deliveryMethod: String(formData.get("deliveryMethod") ?? ""),
    customerAddress: String(formData.get("customerAddress") ?? ""),
    customerNote: String(formData.get("customerNote") ?? ""),
  };

  // 1. Validasi data pelanggan.
  const parsed = checkoutSchema.safeParse(values);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali data pengiriman.",
      fieldErrors: toFieldErrors(parsed.error),
      values,
      idempotencyKey,
    };
  }

  // 2. Baca item keranjang. Isinya hanya id + jumlah; harga tidak diterima
  //    dari browser sama sekali — server menghitung ulang dari katalog.
  let itemsInput: unknown;
  try {
    itemsInput = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return {
      status: "error",
      message: "Data keranjang tidak terbaca. Muat ulang halaman.",
      idempotencyKey,
    };
  }

  const items = checkoutItemsSchema.safeParse(itemsInput);
  if (!items.success) {
    return {
      status: "error",
      message: items.error.issues[0]?.message ?? "Keranjang tidak valid.",
      values,
      idempotencyKey,
    };
  }

  // 3. Buat order: validasi stok, hitung total, snapshot harga, kurangi stok.
  const result = await createOrder({
    idempotencyKey,
    customerName: parsed.data.customerName,
    customerPhone: parsed.data.customerPhone,
    deliveryMethod: parsed.data.deliveryMethod,
    customerAddress: parsed.data.customerAddress,
    customerNote: parsed.data.customerNote,
    items: items.data,
  });

  if (!result.ok) {
    return {
      status: "error",
      message: result.error,
      issues: result.issues,
      values,
      // Keranjang berubah sejak percobaan sebelumnya: pakai key baru agar
      // klik berikutnya membuat order untuk isi keranjang yang sekarang.
      idempotencyKey:
        result.code === "IDEMPOTENCY_PAYLOAD_MISMATCH"
          ? crypto.randomUUID()
          : idempotencyKey,
    };
  }

  // Stok berubah → segarkan katalog.
  revalidatePath("/");
  revalidatePath("/produk");

  return {
    status: "success",
    paymentHref: `/pembayaran/${result.order.orderNumber}?token=${encodeURIComponent(result.order.accessToken)}`,
    orderedItems: result.order.items.map(({ productId, quantity }) => ({ productId, quantity })),
  };
}
