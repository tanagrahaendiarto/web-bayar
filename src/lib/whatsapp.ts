import type { Order } from "@/types";
import { formatRupiah } from "@/lib/utils";
import { siteConfig } from "@/lib/site";
import { orderStatusMeta, paymentStatusMeta } from "@/lib/status";

/**
 * Draft konfirmasi pesanan uji. Pembeli bisa meninjaunya sebelum mengirim.
 */
export function buildWhatsAppMessage(order: Order) {
  const lines = [
    `Halo panitia ${siteConfig.name}, saya ingin konfirmasi pesanan uji.`,
    "",
    `Nomor pesanan: ${order.orderNumber}`,
    `Nama: ${order.customerName}`,
    `Metode: ${siteConfig.delivery[order.deliveryMethod].label}`,
    `Status pesanan: ${orderStatusMeta[order.orderStatus].label}`,
    `Status simulasi pembayaran: ${paymentStatusMeta[order.paymentStatus].label}`,
    "",
    "Produk:",
    ...order.items.map(
      (item) =>
        `- ${item.productName} × ${item.quantity} = ${formatRupiah(item.subtotal)}`,
    ),
    "",
    `Total simulasi: ${formatRupiah(order.total)}`,
  ];
  return lines.join("\n");
}

export function buildWhatsAppLink(phone: string, message: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
