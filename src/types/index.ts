/* ──────────────────────────────────────────────────────────────
   Tipe domain = "kontrak" antara lapisan data dan UI.
   FASE 3 memakai mock di src/lib/db; FASE 4 menggantinya dengan
   Supabase tanpa mengubah komponen yang memakai tipe ini.
   ────────────────────────────────────────────────────────────── */

export type Category = {
  id: string;
  name: string;
  slug: string;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string;
  categoryId: string;
  isActive: boolean;
  isFeatured: boolean;
  createdAt: string;
};

/** Produk + kategori, bentuk yang dipakai kartu katalog. */
export type ProductWithCategory = Product & { category: Category };

export type PaymentStatus =
  | "UNPAID"
  | "WAITING_VERIFICATION"
  | "PAID"
  | "REJECTED";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";

export type DeliveryMethod = "pickup" | "delivery";

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string;
  /** Snapshot nama & harga saat checkout — riwayat tidak ikut berubah. */
  productName: string;
  productPrice: number;
  quantity: number;
  subtotal: number;
};

export type Order = {
  id: string;
  orderNumber: string;
  /** Rahasia untuk membuka halaman status; tidak pernah ditebak. */
  accessToken: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string | null;
  customerNote: string | null;
  deliveryMethod: DeliveryMethod;
  subtotal: number;
  total: number;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  paymentProofUrl: string | null;
  paymentProofUploadedAt: string | null;
  adminNote: string | null;
  /** Batas akhir pembayaran (di-arm ulang 24 jam setelah bukti ditolak). */
  paymentDueAt: string;
  /** Non-null = stok sudah dikembalikan; restock kedua mustahil. */
  stockRestoredAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
};

/** Satu baris keranjang di browser (localStorage). */
export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  imageUrl: string;
  stock: number;
  quantity: number;
};
