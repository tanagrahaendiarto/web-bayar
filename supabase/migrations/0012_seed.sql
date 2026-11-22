-- 0012 — seed katalog.
--
-- Prinsip: menjalankan seed berulang kali TIDAK boleh mengubah data yang
-- sedang dipakai. Karena itu `price` dan `stock` hanya ditulis saat baris
-- pertama kali dibuat — `on conflict do update` sengaja tidak menyertakan
-- keduanya. Menjalankan ulang seed di DB dev yang sedang diuji tidak akan
-- mengembalikan stok ke angka awal.
--
-- Perubahan harga/stok yang sesungguhnya = aksi manual di Studio/SQL.
-- Satu-satunya reset penuh adalah `supabase db reset` (yang menghapus DB).

insert into public.categories (slug, name, sort_order) values
  ('pakaian',  'Pakaian',  1),
  ('aksesori', 'Aksesori', 2),
  ('peralatan', 'Peralatan', 3),
  ('camilan',  'Camilan',  4)
on conflict (slug) do update
  set name       = excluded.name,
      sort_order = excluded.sort_order;

insert into public.products (
  slug, name, description, price, stock, image_url,
  category_id, is_active, is_featured, created_at
) values
  ('kaos-karsa-2026', 'Kaos KARSA 2026',
   'Kaos katun combed 30s dengan sablon plastisol. Desain edisi kegiatan, nyaman dipakai harian, tersedia ukuran M sampai XXL (tulis ukuran di catatan pesanan).',
   95000, 42, '/products/kaos-karsa.svg',
   (select id from public.categories where slug = 'pakaian'), true, true,
   '2026-11-01T08:00:00Z'),

  ('hoodie-panitia', 'Hoodie Panitia',
   'Hoodie fleece tebal 280gsm dengan bordir logo kegiatan. Potongan unisex, hangat untuk malam acara, dan jadi kenang-kenangan panitia.',
   165000, 18, '/products/hoodie-panitia.svg',
   (select id from public.categories where slug = 'pakaian'), true, true,
   '2026-11-02T08:00:00Z'),

  ('totebag-kanvas', 'Totebag Kanvas',
   'Tas kanvas 12 oz dengan jahitan ganda dan sablon satu sisi. Kuat untuk buku, laptop 14 inci, dan belanja harian.',
   65000, 55, '/products/totebag-kanvas.svg',
   (select id from public.categories where slug = 'aksesori'), true, true,
   '2026-11-03T08:00:00Z'),

  ('sticker-pack', 'Sticker Pack (5 pcs)',
   'Lima stiker vinyl tahan air dengan ilustrasi kegiatan. Cocok untuk laptop, botol minum, atau casing HP.',
   25000, 120, '/products/sticker-pack.svg',
   (select id from public.categories where slug = 'aksesori'), true, false,
   '2026-11-04T08:00:00Z'),

  ('lanyard-id', 'Lanyard + ID Holder',
   'Tali lanyard cetak penuh dengan holder kartu transparan. Praktis untuk kartu mahasiswa dan ID panitia.',
   30000, 80, '/products/lanyard-id.svg',
   (select id from public.categories where slug = 'aksesori'), true, false,
   '2026-11-05T08:00:00Z'),

  ('tumbler-500ml', 'Tumbler 500 ml',
   'Tumbler stainless double-wall, tahan panas dan dingin hingga 8 jam. Tutup rapat, aman dibawa di tas.',
   89000, 24, '/products/tumbler.svg',
   (select id from public.categories where slug = 'peralatan'), true, true,
   '2026-11-06T08:00:00Z'),

  ('snack-box', 'Snack Box Kegiatan',
   'Paket camilan lokal: kue basah, roti, dan air mineral. Dibuat harian oleh UMKM binaan, diambil di lokasi acara.',
   35000, 60, '/products/snack-box.svg',
   (select id from public.categories where slug = 'camilan'), true, false,
   '2026-11-07T08:00:00Z'),

  ('payung-lipat', 'Payung Lipat',
   'Payung lipat tiga dengan lapisan anti-UV dan rangka fiber. Ringkas masuk tas, cocok untuk musim hujan.',
   75000, 9, '/products/payung.svg',
   (select id from public.categories where slug = 'peralatan'), true, false,
   '2026-11-08T08:00:00Z')
on conflict (slug) do update
  set name        = excluded.name,
      description = excluded.description,
      image_url   = excluded.image_url,
      is_active   = excluded.is_active,
      is_featured = excluded.is_featured,
      category_id = excluded.category_id;
      -- price, stock, created_at SENGAJA tidak di-update: lihat header.
