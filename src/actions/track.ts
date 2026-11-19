"use server";

import { redirect } from "next/navigation";
import { getOrderForCustomer } from "@/lib/db/orders";
import { toFieldErrors, trackOrderSchema } from "@/lib/validators/order";

export type TrackState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Isian terakhir; jadi defaultValue form agar reset pasca-gagal tidak mengosongkan field. */
  values?: { orderNumber: string; token: string };
};

export async function trackOrder(
  _prev: TrackState,
  formData: FormData,
): Promise<TrackState> {
  const values = {
    orderNumber: String(formData.get("orderNumber") ?? ""),
    token: String(formData.get("token") ?? ""),
  };

  const parsed = trackOrderSchema.safeParse(values);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali data yang dimasukkan.",
      fieldErrors: toFieldErrors(parsed.error),
      values,
    };
  }

  const order = await getOrderForCustomer(parsed.data.orderNumber, parsed.data.token);
  if (!order) {
    // Pesan sengaja umum: jangan bocorkan apakah nomor order ada atau tidak.
    return {
      status: "error",
      message:
        "Nomor pesanan dan token tidak cocok. Periksa kembali tautan dari halaman setelah checkout.",
      values,
    };
  }

  redirect(`/pesanan/${order.orderNumber}?token=${encodeURIComponent(parsed.data.token)}`);
}
