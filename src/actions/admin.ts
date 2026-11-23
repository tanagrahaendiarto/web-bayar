"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getAdminOrder } from "@/lib/db/admin";
import { createClient } from "@/lib/supabase/server";

export type AdminActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const INITIAL_ERROR = "Aksi ditolak server. Muat ulang halaman lalu coba lagi.";

const CODE_MESSAGE: Record<string, string> = {
  NOT_FOUND: "Pesanan tidak ditemukan.",
  INVALID_STATE:
    "Status pesanan sudah berubah atau transisi ini tidak diizinkan. Muat ulang halaman.",
  NO_CHANGE: "Pesanan sudah dibatalkan atau kedaluwarsa.",
  REASON_REQUIRED: "Alasan wajib diisi minimal 3 karakter.",
};

function failure(data: unknown): AdminActionState {
  const code = (data as { code?: string } | null)?.code;
  return { status: "error", message: (code && CODE_MESSAGE[code]) || INITIAL_ERROR };
}

function rpcError(message: string): AdminActionState {
  if (message.includes("FORBIDDEN")) {
    return { status: "error", message: "Sesi admin tidak valid. Masuk ulang." };
  }
  console.error("[admin action]", message);
  return { status: "error", message: "Terjadi gangguan server. Coba lagi." };
}

function fresh(id: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${id}`);
}

/**
 * Terima / tolak bukti pembayaran. Ditolak wajib beralasan; server memutar
 * ulang deadline 24 jam dari waktu penolakan (0006).
 */
export async function adminVerifyPaymentAction(
  state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void state;
  await requireAdmin();

  const id = String(formData.get("orderId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!id || (decision !== "approve" && decision !== "reject")) {
    return { status: "error", message: INITIAL_ERROR };
  }
  if (decision === "reject" && note.length < 3) {
    return { status: "error", message: CODE_MESSAGE.REASON_REQUIRED };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_verify_payment", {
    p_order_id: id,
    p_approve: decision === "approve",
    p_note: note,
  });

  if (error) return rpcError(error.message);
  if (!(data as { ok?: boolean } | null)?.ok) return failure(data);

  fresh(id);
  return {
    status: "success",
    message:
      decision === "approve"
        ? "Pembayaran diterima. Pesanan dikonfirmasi."
        : "Bukti ditolak. Pelanggan punya 24 jam untuk mengunggah ulang.",
  };
}

/** Maju satu langkah: CONFIRMED → PROCESSING → COMPLETED (hanya bila PAID). */
export async function adminSetOrderStatusAction(
  state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void state;
  await requireAdmin();

  const id = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || (status !== "PROCESSING" && status !== "COMPLETED")) {
    return { status: "error", message: INITIAL_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_set_order_status", {
    p_order_id: id,
    p_status: status,
  });

  if (error) return rpcError(error.message);
  if (!(data as { ok?: boolean } | null)?.ok) return failure(data);

  fresh(id);
  return {
    status: "success",
    message: status === "PROCESSING" ? "Pesanan mulai diproses." : "Pesanan ditandai selesai.",
  };
}

/**
 * Batalkan + restock. Untuk pesanan PAID, admin wajib mencentang pernyataan
 * bahwa barang belum diserahkan — refund uang adalah proses manual.
 */
export async function adminCancelOrderAction(
  state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void state;
  await requireAdmin();

  const id = String(formData.get("orderId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const confirmed = formData.get("confirm_unshipped") === "on";

  if (!id) return { status: "error", message: INITIAL_ERROR };
  if (reason.length < 3) {
    return { status: "error", message: CODE_MESSAGE.REASON_REQUIRED };
  }

  const order = await getAdminOrder(id);
  if (!order) return { status: "error", message: CODE_MESSAGE.NOT_FOUND };
  if (order.paymentStatus === "PAID" && !confirmed) {
    return {
      status: "error",
      message: "Centang pernyataan bahwa barang belum diserahkan sebelum membatalkan.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_cancel_order", {
    p_order_id: id,
    p_reason: reason,
  });

  if (error) return rpcError(error.message);
  if (!(data as { ok?: boolean } | null)?.ok) return failure(data);

  fresh(id);
  return {
    status: "success",
    message: "Pesanan dibatalkan dan stok dikembalikan. Refund (bila ada) diproses manual.",
  };
}

/** Tombol "Proses order kedaluwarsa" — idempoten, aman ditekan berulang. */
export async function adminExpireOrdersAction(
  state: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  void state;
  void formData;
  await requireAdmin();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("expire_unpaid_orders");

  if (error) return rpcError(error.message);

  const result = data as { ok?: boolean; expired?: number } | null;
  if (!result?.ok) return failure(data);

  revalidatePath("/admin");
  const expired = result.expired ?? 0;
  return {
    status: "success",
    message:
      expired === 0
        ? "Tidak ada pesanan yang melewati batas pembayaran."
        : `${expired} pesanan kedaluwarsa dan stoknya dikembalikan.`,
  };
}
