/*
  Konfigurasi konten situs. Semua teks yang mungkin diganti panitia
  hidup di sini supaya tidak tersebar di komponen.
  FASE 6 akan memindahkan bagian "store settings" ke tabel Supabase.
*/
export const siteConfig = {
  name: "KARSA",
  shortName: "KARSA",
  tagline: "Setiap pembelian punya tujuan",

  event: {
    // Nama resmi kegiatan diisi panitia; placeholder netral untuk sekarang.
    title: "Kegiatan Penggalangan Dana 2026",
    period: "1–20 Desember 2026",
    location: "Gedung A, Kampus Utama",
    description:
      "Seluruh hasil penjualan digunakan untuk program pengabdian masyarakat, beasiswa internal, dan operasional kegiatan mahasiswa.",
    fundraisingTarget: "Rp25.000.000",
  },

  delivery: {
    pickup: {
      label: "Ambil di loket acara",
      description: "Loket panitia di Gedung A lantai 1, Senin–Jumat 09.00–16.00 WIB.",
      fee: 0,
    },
    delivery: {
      label: "Diantar sekitar kampus",
      description: "Diantar panitia ke area kampus tanpa biaya tambahan, 1–2 hari kerja.",
      fee: 0,
    },
  },

  faq: [
    {
      question: "Apakah harus punya akun untuk memesan?",
      answer:
        "Tidak. Cukup isi nama dan nomor WhatsApp saat checkout. Nomor pesanan dan tautan status akan muncul setelah pesanan dibuat.",
    },
    {
      question: "Bagaimana cara menguji pembayaran?",
      answer:
        "Tidak perlu transfer. Unduh bukti contoh dari halaman simulasi pembayaran, lalu unggah file itu untuk diperiksa panitia.",
    },
    {
      question: "Berapa lama verifikasi pembayaran?",
      answer:
        "Panitia memeriksa bukti pembayaran maksimal 1×24 jam pada hari kerja. Status akan berubah menjadi Lunas setelah diverifikasi.",
    },
    {
      question: "Bisakah pesanan dibatalkan?",
      answer:
        "Bisa, selama pesanan belum diproses. Hubungi panitia lewat tombol WhatsApp dengan menyertakan nomor pesanan.",
    },
  ],
} as const;

/** Nomor WhatsApp admin dari environment (bukan di-hardcode di UI). */
export function getAdminWhatsApp() {
  const fromEnv = process.env.ADMIN_WHATSAPP_NUMBER?.replace(/\D/g, "");
  return fromEnv && fromEnv.length >= 9 ? fromEnv : null;
}
