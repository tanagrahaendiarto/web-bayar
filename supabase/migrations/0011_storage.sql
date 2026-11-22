-- 0011 — Storage: bucket privat + policy bukti pembayaran.
--
-- Tata kelola path:  payment-proofs/{order_number}/{access_token}/{uuid}.{ext}
--
-- Lapisan kerahasiaan (semuanya harus dilewati sekaligus):
--   1. bucket privat  → tidak ada URL publik yang bisa dibaca siapa pun;
--   2. folder 1 = nomor order, folder 2 = token 32 hex → harus tahu keduanya;
--   3. nama file = UUID baru → tidak bisa ditebak/di-enumerasi;
--   4. policy memanggil private.order_token_valid() → token salah = 403.
--
-- Ukuran & tipe ditegakkan DUA KALI: setting bucket di bawah, dan CHECK
-- constraint pada payment_proofs (0002). Yang kedua tetap berlaku walau
-- seseorang mengunggah lewat jalur lain.
--
-- ponytail: kalau storage-api tidak bisa jalan (Docker Desktop rusak), blok
-- ini di-skip supaya `supabase start` tetap hijau; jalankan
-- scripts/db-checks.mjs untuk bootstrap lokal + verifikasi policy.
-- Upgrade path: pakai Supabase hosted / storage-api sehat, lalu hapus guard.

do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage.objects belum ada — bucket storage dilewati';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'payment-proofs',
    'payment-proofs',
    false,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  )
  on conflict (id) do update
    set public             = false,
        file_size_limit    = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  -- Idempoten: migrasi bisa diulang setelah bootstrap storage lokal.
  drop policy if exists proofs_insert_owner  on storage.objects;
  drop policy if exists proofs_select_owner  on storage.objects;
  drop policy if exists proofs_admin_all     on storage.objects;

  -- ── Unggah: pelanggan (anon) dan admin ──────────────────────────────────
  -- Policy tidak memanggil `update`: kalau dua submit bersamaan, keduanya
  -- menulis nama file UUID yang berbeda, jadi tidak perlu menimpa.
  create policy proofs_insert_owner on storage.objects
    for insert to anon, authenticated
    with check (
      bucket_id = 'payment-proofs'
      and (storage.foldername(name))[1] ~ '^ORD-[0-9]{8}-[0-9]{4}$'
      and (storage.foldername(name))[2] ~ '^[0-9a-f]{32}$'
      and private.order_token_valid(
            (storage.foldername(name))[1],
            (storage.foldername(name))[2])
    );

  -- ── Baca: pemilik token boleh membuat signed URL untuk dirinya sendiri ──
  -- Pelanggan memeriksa hasil unggahannya sendiri; admin memakai policy di
  -- bawah. Tanpa policy ini, pemilik tidak bisa membuat signed URL walau
  -- sudah mengunggah filenya.
  create policy proofs_select_owner on storage.objects
    for select to anon, authenticated
    using (
      bucket_id = 'payment-proofs'
      and private.order_token_valid(
            (storage.foldername(name))[1],
            (storage.foldername(name))[2])
    );

  -- ── Admin: akses penuh (lihat semua, koreksi, bersihkan) ─────────────────
  create policy proofs_admin_all on storage.objects
    for all to authenticated
    using (bucket_id = 'payment-proofs' and (select private.is_admin()))
    with check (bucket_id = 'payment-proofs' and (select private.is_admin()));
end $$;

-- Sengaja TIDAK dibuat:
--   * policy apa pun pada bucket lain → bucket itu tetap tertutup RLS;
--   * policy DELETE untuk anon → riwayat bukti tidak bisa dihapus pelanggan
--     (sesuai keputusan: payment_proofs append-only).
