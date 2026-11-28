# Migrasi Linux → Windows (web-bayar)

> **Status:** Runbook siap pakai.
> **Cakupan:** memindahkan project dari HDD NTFS Linux ke Windows 11, termasuk
> Docker Desktop, Supabase lokal, dan verifikasi akhir.
> **Tidak termasuk:** perubahan skema database, deployment produksi, atau
> konfigurasi Supabase hosted (lihat §11 untuk fallback).
>
> **Kunci:** source hanya 3.3 MB. `node_modules` (523 MB) dan `.next` (422 MB)
> adalah artefak Linux yang **wajib dibuang**, bukan dipindahkan.

---

## 1. Ringkasan & Asumsi

| Item | Nilai |
|---|---|
| Asal | Linux, project di HDD NTFS (`/mnt/HDD/LINUX/CODE/web/web-bayar`) |
| Tujuan | Windows 11, `C:\dev\web-bayar` |
| Stack | Next.js 16.4.6 · React 19 · Tailwind 4 · Supabase lokal (Docker) |
| Node | 24 LTS (minimum 20.9) |
| Supabase CLI | 3.4.0 (devDependency, terkunci di lockfile) |
| Port Supabase | API `54421`, DB `54422` |
| Git remote | `git@github.com:tanagrahaendiarto/web-bayar.git` (private) |

Asumsi: Windows 11 (Home atau Pro), akses admin, dan internet untuk menarik
image Docker ±5 GB.

---

## 2. Prasyarat

Install berurutan. **Jangan lompat ke Docker sebelum WSL2 aktif.**

| # | Komponen | Cara | Catatan |
|---|---|---|---|
| 1 | WSL2 | PowerShell admin: `wsl --install` → reboot | Wajib untuk Docker Desktop |
| 2 | Docker Desktop | docker.com, pilih WSL 2 backend | Jangan pakai Hyper-V |
| 3 | Node 24 | `fnm` (disarankan) atau installer resmi | Cek: `node -v` |
| 4 | Git for Windows | git-scm.com | Sekalian Git Bash |
| 5 | Auth GitHub | SSH key baru atau PAT | Key Linux tidak ikut |

Setelah Git terpasang, set identitas (config global Linux **tidak** ikut):

```powershell
git config --global user.name "tanagrahaendiarto"
git config --global user.email "tanagraha12@gmail.com"
```

Buat SSH key baru dan daftarkan ke GitHub (Settings → SSH and GPG keys):

```powershell
ssh-keygen -t ed25519 -C "windows"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh -T git@github.com   # harus: "Hi tanagrahaendiarto!"
```

---

## 3. Fase A — Backup ke GitHub

**Lakukan ini sebelum menyentuh apa pun.** Sebelum fase ini, HDD adalah
satu-satunya salinan kode.

```powershell
git clone git@github.com:tanagrahaendiarto/web-bayar.git C:\dev\web-bayar
cd C:\dev\web-bayar
git log --oneline -3
```

Verifikasi:

- `git log` menampilkan commit terakhir `chore: dokumentasi migrasi windows`.
- `.env.local` **tidak ada** (memang tidak di-commit) — akan dibuat di §4.
- `.env.example` ada.

---

## 4. Fase B — Pindah file & konfigurasi lokal

### 4.1 Yang dibawa vs dibuang

| Item | Aksi |
|---|---|
| `src/`, `supabase/`, `scripts/`, `public/`, `docs/` | Ikut lewat `git clone` |
| `.env.local` | **Copy manual** dari HDD (USB/scp). Gitignored |
| `node_modules/` | **Jangan** — binary Linux |
| `.next/` | **Jangan** — cache Turbopack Linux |
| `tsconfig.tsbuildinfo` | **Jangan** — cache TS |
| `graphify-out/` | Gitignored; dibuat ulang oleh tool graphify di Windows |

Kalau ingin graph-nya langsung ada, copy `graphify-out/` manual (797 KB).

### 4.2 `.env.local`

Isi wajib (nilai dari HDD, jangan di-commit):

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54421
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
ADMIN_WHATSAPP_NUMBER=628xxxxxxxxxx
```

> `ADMIN_WHATSAPP_NUMBER` dibaca server-side di `src/lib/site.ts`. Tanpa ini,
> tombol konfirmasi WhatsApp tidak muncul dan smoke test gagal. Di Linux
> nilainya biasanya di-set inline (`VAR=x npm run dev`) — syntax itu **tidak
> berlaku di PowerShell**, jadi taruh di sini.

### 4.3 Line ending

Git for Windows sering memasang `core.autocrlf=true`, yang membuat ratusan
file terlihat "modified". Set repo-local:

```powershell
git config core.autocrlf false
git status   # harus bersih
```

`.gitattributes` di repo sudah menetapkan `* text=auto eol=lf`, jadi LF tetap
dipakai di working tree.

### 4.4 PowerShell execution policy

Kalau `npm` gagal dengan *"npm.ps1 cannot be loaded because running scripts is
disabled"*:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Alternatif: pakai **Git Bash** untuk semua perintah di dokumen ini.

---

## 5. Fase C — Setup awal

```powershell
cd C:\dev\web-bayar
npm ci                              # bukan npm install — pakai lockfile
npx playwright install chromium
```

`npm ci` akan memasang binary Windows yang benar (`@next/swc-win32-x64-msvc`,
`lightningcss-win32-x64-msvc`, `@img/sharp-win32-x64`) — semuanya sudah ada di
`package-lock.json`.

### 5.1 Exclude dari Windows Defender

Real-time scan bisa memperlambat `next dev` 2–3×. Tambahkan lewat PowerShell
admin:

```powershell
Add-MpPreference -ExclusionPath "C:\dev\web-bayar\node_modules"
Add-MpPreference -ExclusionPath "C:\dev\web-bayar\.next"
Add-MpPreference -ExclusionPath "$env:LOCALAPPDATA\Docker"
```

---

## 6. Fase D — Docker & Supabase lokal

### 6.1 Setelan Docker Desktop

| Setting | Nilai |
|---|---|
| General → Use the WSL 2 based engine | ✅ |
| Resources → Memory | 6 GB |
| Resources → CPUs | 4 |
| Resources → File sharing | tidak perlu (project di C:) |
| Start Docker Desktop on login | opsional |

Siapkan ruang ±15 GB di C: (image stack ±5 GB + VHDX + `node_modules`/`.next`).

Kalau WSL2 terlalu rakus RAM, buat `%USERPROFILE%\.wslconfig`:

```ini
[wsl2]
memory=6GB
processors=4
```

lalu `wsl --shutdown`.

### 6.2 Data database tidak ikut pindah

Data Supabase ada di Docker volume `supabase_db_web-bayar`, di dalam VHDX WSL2
(`%LOCALAPPDATA%\Docker\wsl\...`) — **bukan** di folder project. Memindahkan
folder tidak memindahkan database. Di Windows, DB dibangun ulang dari
`supabase/migrations` + `seed.sql`.

Kalau ada data tes yang ingin dipertahankan, dump dulu **di mesin Linux**:

```bash
npx supabase db dump --data-only -f /tmp/web-bayar-data.sql
```

Untuk dev, biasanya tidak perlu — `db reset` + `admin:create` sudah cukup.

### 6.3 Nyalakan stack

```powershell
npx supabase start      # tarik image ±5 GB, 10–30 menit pertama kali
npx supabase status     # catat API_URL & PUBLISHABLE_KEY
npx supabase db reset   # 12 migrasi + seed
npm run admin:create    # akun admin di auth.users
```

`npm run admin:create` mencetak email + sandi acak. Simpan.

Catatan: `studio` dan `storage` memang **disabled** di `supabase/config.toml`.
Skema storage tetap dibuat oleh migrasi `0011`; kalau `storage-api` gagal naik
(masalah umum Docker Desktop), `scripts/db-checks.mjs` sudah punya bootstrap
otomatis lewat `supabase/tests/local-storage-bootstrap.sql`.

### 6.4 Perintah harian

```powershell
npx supabase start           # Docker Desktop harus jalan dulu
npx supabase stop            # volume tetap ada
npx supabase stop --no-backup  # hapus volume (DB hilang)
npx supabase db reset        # bangun ulang dari migrasi + seed
```

`npm run db:check` dan `npm run admin:create` **gagal kalau Docker belum
jalan** — itu bukan error kode.

---

## 7. Fase E — Patch portabilitas (sudah ada di repo)

Tidak ada yang perlu kamu lakukan; bagian ini menjelaskan kenapa kode terlihat
begitu.

| File | Perubahan |
|---|---|
| `scripts/db-checks.mjs` | `execFileSync` diberi `shell: true` di Windows — `npx` adalah `npx.cmd`, dan Node ≥20 menolak spawn `.cmd` tanpa shell (`EINVAL`) |
| `scripts/create-admin.mjs` | Idem |
| `scripts/smoke.mjs` | Workaround path Chromium Linux dihapus; sekarang butuh `npx playwright install chromium` |
| `package.json` | `supabase: 3.4.0` di devDependencies (versi terkunci) + `engines.node >= 20.9` |
| `.nvmrc` | `24` |
| `.gitattributes` | `* text=auto eol=lf` + rule binary |

---

## 8. Fase F — Verifikasi

Jalankan berurutan. Jangan lanjut kalau ada yang gagal.

| # | Perintah | Hasil yang diharapkan |
|---|---|---|
| 1 | `node -v` | `v24.x` |
| 2 | `git status` | bersih |
| 3 | `npm run lint` | tanpa error |
| 4 | `npm run build` | sukses, tanpa warning platform |
| 5 | `npm run dev` | siap di `http://localhost:3000` |
| 6 | Buka homepage | produk tampil, gambar `qris.jpeg` & favicon tampil |
| 7 | `npm run db:check` | `✓ SQL checks` … `✓ db advisors bersih` |
| 8 | `node scripts/smoke.mjs http://localhost:3000` | semua langkah `✓`, exit code 0 |

Kalau 1–8 lolos, migrasi selesai. Baru setelah itu hapus salinan di HDD
(atau simpan sebagai backup — 948 MB).

Windows Firewall akan meminta izin saat `next dev` pertama kali: **allow**
untuk private network.

---

## 9. Troubleshooting

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Cannot find module '@next/swc-win32-x64-msvc'` | `node_modules` dari Linux | hapus `node_modules`, `npm ci` |
| `npm.ps1 cannot be loaded…` | execution policy | §4.4 |
| `EINVAL` saat `npm run db:check` | `npx` bukan `npx.cmd` | sudah dipatch; pastikan `git pull` |
| Ratusan file "modified" | `core.autocrlf=true` | `git config core.autocrlf false` |
| Docker stuck "starting" | WSL2/virtualisasi | `wsl --update`, aktifkan VT-x/AMD-V di BIOS |
| `supabase start` gagal mount | drive tidak di-share | Settings → Resources → File sharing |
| `port is already allocated` | 54421/54422 dipakai | `netstat -ano \| findstr :54421` |
| `storage-api` crash loop | isu Docker Desktop | `db:check` pakai bootstrap otomatis |
| WSL2 makan RAM | tanpa batas | `.wslconfig` (§6.1) |
| `next dev` sangat lambat | Defender + HDD | exclusion (§5.1); pindah ke C: |
| `npm ci` gagal di Windows | lockfile tak punya binary win32 | lockfile sudah diverifikasi: 48 entri win32 |
| Build hang tanpa pesan | antivirus pihak ketiga | exclusion / matikan sementara |

---

## 10. Rollback

Kalau Windows gagal total, kode tetap aman di dua tempat: GitHub dan HDD.

```bash
# Di Linux
git clone git@github.com:tanagrahaendiarto/web-bayar.git
cd web-bayar
npm ci
npx playwright install chromium
npx supabase start
npx supabase db reset
```

`.env.local` diambil dari backup. Database lokal Linux lama masih ada di
volume `supabase_db_web-bayar` selama tidak dihapus.

**Jangan** jalankan `npx supabase stop --no-backup` di Linux sebelum migrasi
dinyatakan sukses.

---

## 11. Keamanan & catatan

- Repo **private**. Jangan dijadikan publik tanpa audit ulang history.
- `.env.local` tidak pernah masuk git (diverifikasi: tidak ada di history).
  Yang di-commit hanya `.env.example` tanpa nilai.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` memang publik (tunduk RLS). **Service
  role key tidak boleh** masuk `.env.local` aplikasi — hanya dipakai
  `scripts/create-admin.mjs` lewat `supabase status`.
- Kalau `.env.local` pernah tersalin ke tempat tidak aman (chat, cloud publik),
  rotasi publishable key di Supabase Dashboard.
- **Dual-boot:** kalau Windows dan Linux memakai HDD NTFS yang sama, matikan
  Fast Startup dan hibernation. Kalau tidak, filesystem tertinggal dalam
  keadaan "in use" dan Linux bisa menolak mount atau merusak data.

  ```powershell
  powercfg /h off
  ```

  Selalu shutdown penuh sebelum berpindah OS.
- **Fallback tanpa Docker:** pakai Supabase hosted. `npx supabase link
  --project-ref <ref>`, `npx supabase db push`, lalu isi `.env.local` dengan URL
  dan key hosted. Aplikasi tetap normal, tapi `npm run db:check` tidak jalan
  apa adanya karena skrip itu mengasumsikan Docker lokal.
