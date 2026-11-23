import { z } from "zod";

/*
  VALIDASI CHECKOUT — berjalan di server (Server Action).
  Validasi di browser hanya untuk kenyamanan; aturan yang mengikat
  selalu yang ada di file ini.
*/

export const checkoutSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter.")
      .max(80, "Nama maksimal 80 karakter."),
    customerPhone: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s-]/g, ""))
      .refine(
        (value) => /^(?:\+62|62|0)8[1-9][0-9]{6,11}$/.test(value),
        "Masukkan nomor WhatsApp Indonesia yang valid, contoh 081234567890.",
      ),
    deliveryMethod: z.enum(["pickup", "delivery"], {
      message: "Pilih metode pengambilan atau pengiriman.",
    }),
    customerAddress: z
      .string()
      .trim()
      .max(300, "Alamat maksimal 300 karakter.")
      .optional(),
    customerNote: z
      .string()
      .trim()
      .max(500, "Catatan maksimal 500 karakter.")
      .optional(),
  })
  .refine(
    (data) =>
      data.deliveryMethod === "pickup" ||
      (data.customerAddress?.length ?? 0) >= 10,
    {
      path: ["customerAddress"],
      message: "Alamat minimal 10 karakter untuk metode pengiriman.",
    },
  );

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const checkoutItemSchema = z.object({
  productId: z.string().min(1, "Produk tidak valid."),
  quantity: z.number().int().min(1, "Jumlah minimal 1.").max(99, "Jumlah maksimal 99."),
});

export const checkoutItemsSchema = z
  .array(checkoutItemSchema)
  .min(1, "Keranjang masih kosong.")
  .max(50, "Terlalu banyak jenis produk dalam satu pesanan.");

export const trackOrderSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine(
      // Format persis next_order_number(): ORD-YYYYMMDD + urutan 4 digit
      // nol-padded (0001…9999). Regex longgar lama (4–6 digit alfanumerik)
      // membuat input tak valid lolos sampai RPC, lalu jadi pesan generik.
      (value) => /^ORD-[0-9]{8}-[0-9]{4}$/.test(value),
      "Format nomor pesanan: ORD-YYYYMMDD-XXXX, tertera setelah checkout.",
    ),
  token: z
    .string()
    .trim()
    .min(16, "Token pesanan tidak valid. Salin dari halaman setelah checkout."),
});

/** Ubah error zod menjadi map { namaField: pesan }. */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    fieldErrors[field] ??= issue.message;
  }
  return fieldErrors;
}
