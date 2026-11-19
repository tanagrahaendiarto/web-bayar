import type { Category, Product } from "@/types";

/*
  DATA SEMENTARA FASE 3.
  Satu-satunya tempat produk dummy boleh hidup. Komponen UI tidak pernah
  menyebut nama/harga produk secara langsung — semuanya lewat src/lib/db.

  Di FASE 4 file ini berhenti dipakai: tabel `categories` & `products` di
  Supabase mengambil alih, dan hanya implementasi di src/lib/db/*.ts yang
  berubah.
*/

export const mockCategories: Category[] = [
  { id: "cat-apparel", name: "Pakaian", slug: "pakaian" },
  { id: "cat-accessory", name: "Aksesori", slug: "aksesori" },
  { id: "cat-gear", name: "Peralatan", slug: "peralatan" },
  { id: "cat-food", name: "Camilan", slug: "camilan" },
];

const created = (day: number) => `2026-11-${String(day).padStart(2, "0")}T08:00:00.000Z`;

export const mockProducts: Product[] = [
  {
    id: "prd-kaos-karsa",
    slug: "kaos-karsa-2026",
    name: "Kaos KARSA 2026",
    description:
      "Kaos katun combed 30s dengan sablon plastisol. Desain edisi kegiatan, nyaman dipakai harian, tersedia ukuran M sampai XXL (tulis ukuran di catatan pesanan).",
    price: 95000,
    stock: 42,
    imageUrl: "/products/kaos-karsa.svg",
    categoryId: "cat-apparel",
    isActive: true,
    isFeatured: true,
    createdAt: created(1),
  },
  {
    id: "prd-hoodie-panitia",
    slug: "hoodie-panitia",
    name: "Hoodie Panitia",
    description:
      "Hoodie fleece tebal 280gsm dengan bordir logo kegiatan. Potongan unisex, hangat untuk malam acara, dan jadi kenang-kenangan panitia.",
    price: 165000,
    stock: 18,
    imageUrl: "/products/hoodie-panitia.svg",
    categoryId: "cat-apparel",
    isActive: true,
    isFeatured: true,
    createdAt: created(2),
  },
  {
    id: "prd-totebag-kanvas",
    slug: "totebag-kanvas",
    name: "Totebag Kanvas",
    description:
      "Tas kanvas 12 oz dengan jahitan ganda dan sablon satu sisi. Kuat untuk buku, laptop 14 inci, dan belanja harian.",
    price: 65000,
    stock: 55,
    imageUrl: "/products/totebag-kanvas.svg",
    categoryId: "cat-accessory",
    isActive: true,
    isFeatured: true,
    createdAt: created(3),
  },
  {
    id: "prd-sticker-pack",
    slug: "sticker-pack",
    name: "Sticker Pack (5 pcs)",
    description:
      "Lima stiker vinyl tahan air dengan ilustrasi kegiatan. Cocok untuk laptop, botol minum, atau casing HP.",
    price: 25000,
    stock: 120,
    imageUrl: "/products/sticker-pack.svg",
    categoryId: "cat-accessory",
    isActive: true,
    isFeatured: false,
    createdAt: created(4),
  },
  {
    id: "prd-lanyard-id",
    slug: "lanyard-id",
    name: "Lanyard + ID Holder",
    description:
      "Tali lanyard cetak penuh dengan holder kartu transparan. Praktis untuk kartu mahasiswa dan ID panitia.",
    price: 30000,
    stock: 80,
    imageUrl: "/products/lanyard-id.svg",
    categoryId: "cat-accessory",
    isActive: true,
    isFeatured: false,
    createdAt: created(5),
  },
  {
    id: "prd-tumbler",
    slug: "tumbler-500ml",
    name: "Tumbler 500 ml",
    description:
      "Tumbler stainless double-wall, tahan panas dan dingin hingga 8 jam. Tutup rapat, aman dibawa di tas.",
    price: 89000,
    stock: 24,
    imageUrl: "/products/tumbler.svg",
    categoryId: "cat-gear",
    isActive: true,
    isFeatured: true,
    createdAt: created(6),
  },
  {
    id: "prd-snack-box",
    slug: "snack-box",
    name: "Snack Box Kegiatan",
    description:
      "Paket camilan lokal: kue basah, roti, dan air mineral. Dibuat harian oleh UMKM binaan, diambil di lokasi acara.",
    price: 35000,
    stock: 60,
    imageUrl: "/products/snack-box.svg",
    categoryId: "cat-food",
    isActive: true,
    isFeatured: false,
    createdAt: created(7),
  },
  {
    id: "prd-payung",
    slug: "payung-lipat",
    name: "Payung Lipat",
    description:
      "Payung lipat tiga dengan lapisan anti-UV dan rangka fiber. Ringkas masuk tas, cocok untuk musim hujan.",
    price: 75000,
    stock: 9,
    imageUrl: "/products/payung.svg",
    categoryId: "cat-gear",
    isActive: true,
    isFeatured: false,
    createdAt: created(8),
  },
];
