This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Staging Karsa

Branch `staging` khusus untuk uji coba pesanan. Tidak ada QRIS asli atau transfer.

1. Buat proyek Supabase khusus staging dan terapkan migrasi:
   ```sh
   npx supabase login
   npx supabase link --project-ref <ref-staging>
   npx supabase db push --dry-run
   npx supabase db push
   ```
   Periksa target sebelum menerapkan migrasi. Migrasi `0012` mengisi katalog contoh. Pastikan bucket `payment-proofs` privat dan pendaftaran publik di Auth dimatikan.
2. Buat pengguna panitia di Supabase Auth. Daftarkan ID pengguna tersebut di SQL Editor staging:
   ```sql
   insert into public.admin_users (user_id, name)
   values ('<uuid-pengguna-auth>', 'Panitia Uji');
   ```
3. Hubungkan checkout branch `staging` ke proyek Vercel khusus uji. Atur `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari proyek staging, lalu deploy. `ADMIN_WHATSAPP_NUMBER` opsional. Jika memakai integrasi Git, pakai Preview dari `staging` dan pastikan nilai staging hanya dipakai oleh deployment uji.
4. Tes checkout dengan data contoh. Dari halaman simulasi, unduh dan unggah bukti PNG, lalu lacak pesanan. Masuk lewat `/admin/login` untuk memverifikasi bukti sebelum membagikan URL.
