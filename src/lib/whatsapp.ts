import type { Order } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { siteConfig } from "@/lib/site";

/**
 * Pesan konfirmasi ke panitia. encodeURIComponent dipakai agar karakter
 * seperti & dan # tidak memotong query string.
 */
export function buildWhatsAppMessage(order: Order) {
  const lines = [
    `Halo panitia ${siteConfig.name}, saya ingin konfirmasi pembayaran.`,
    "",
    `Nomor pesanan: ${order.orderNumber}`,
    `Nama: ${order.customerName}`,
    `Metode: ${siteConfig.delivery[order.deliveryMethod].label}`,
    "",
    "Produk:",
    ...order.items.map(
      (item) =>
        `- ${item.productName} × ${item.quantity} = ${formatRupiah(item.subtotal)}`,
    ),
    "",
    `Total: ${formatRupiah(order.total)}`,
    "",
    "Bukti pembayaran sudah saya unggah di halaman pesanan.",
  ];
  return lines.join("\n");
}

export function buildWhatsAppLink(phone: string, message: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
