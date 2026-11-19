"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createOrder, type StockIssue } from "@/lib/db/orders";
import {
  checkoutItemsSchema,
  checkoutSchema,
  toFieldErrors,
} from "@/lib/validators/order";

export type CheckoutState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  issues?: StockIssue[];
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

export async function submitCheckout(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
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
    };
  }

  // 2. Baca item keranjang. Isinya hanya id + jumlah; harga tidak diterima
  //    dari browser sama sekali — server menghitung ulang dari katalog.
  let itemsInput: unknown;
  try {
    itemsInput = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    return { status: "error", message: "Data keranjang tidak terbaca. Muat ulang halaman." };
  }

  const items = checkoutItemsSchema.safeParse(itemsInput);
  if (!items.success) {
    return {
      status: "error",
      message: items.error.issues[0]?.message ?? "Keranjang tidak valid.",
      values,
    };
  }

  // 3. Buat order: validasi stok, hitung total, snapshot harga, kurangi stok.
  const result = await createOrder({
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
    };
  }

  // Stok berubah → segarkan katalog.
  revalidatePath("/");
  revalidatePath("/produk");
  revalidatePath(`/produk/${result.order.items[0]?.productId}`);

  redirect(
    `/pembayaran/${result.order.orderNumber}?token=${result.order.accessToken}`,
  );
}
