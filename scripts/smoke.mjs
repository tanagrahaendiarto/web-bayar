/**
 * Smoke test alur pelanggan (FASE 3).
 *
 * Jalankan dev server lebih dulu, lalu:
 *   ADMIN_WHATSAPP_NUMBER=6281234567890 npm run dev -- --port 3100
 *   node scripts/smoke.mjs http://localhost:3100
 *
 * Tidak ada framework test: cukup satu skrip yang menjalankan browser asli
 * dan gagal dengan exit code 1 kalau ada langkah yang rusak.
 */
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const base = process.argv[2] ?? "http://localhost:3000";
const shots = join(tmpdir(), "web-bayar-shots");
mkdirSync(shots, { recursive: true });

let step = 0;
function pass(message) {
  step += 1;
  console.log(`✓ ${String(step).padStart(2, "0")} ${message}`);
}
function assert(condition, message) {
  if (!condition) {
    console.error(`✗ GAGAL: ${message}`);
    process.exit(1);
  }
}

// PNG 1x1 transparan untuk uji upload bukti.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const proofPath = join(shots, "bukti.png");
if (!existsSync(proofPath)) writeFileSync(proofPath, png);

// Pakai Chromium yang sudah ada di mesin ini kalau versi bawaan Playwright
// belum diunduh; di mesin lain cukup `npx playwright install chromium`.
const cachedChrome = join(
  process.env.HOME ?? "",
  ".cache/ms-playwright/chromium-1234/chrome-linux64/chrome",
);
const browser = await chromium.launch(
  existsSync(cachedChrome) ? { executablePath: cachedChrome } : {},
);
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});

try {
  // 1. Homepage
  await page.goto(base, { waitUntil: "networkidle" });
  assert(await page.getByRole("heading", { level: 1 }).isVisible(), "H1 homepage tampil");
  assert(
    (await page.getByRole("link", { name: "Lihat produk" }).count()) > 0,
    "CTA hero tampil",
  );
  pass("Homepage merender hero, CTA, dan produk unggulan");

  // 2. Katalog + pencarian + filter + urutan
  await page.goto(`${base}/produk`, { waitUntil: "networkidle" });
  const initialCards = await page.locator("article").count();
  assert(initialCards >= 8, `katalog menampilkan semua produk (${initialCards})`);

  await page.getByLabel("Cari produk").fill("totebag");
  await page.getByRole("button", { name: "Cari" }).click();
  await page.waitForURL(/q=totebag/);
  const searchCards = await page.locator("article").count();
  assert(searchCards === 1, `pencarian menyaring produk (${searchCards})`);
  pass("Pencarian katalog berfungsi");

  await page.goto(`${base}/produk?kategori=camilan`, { waitUntil: "networkidle" });
  assert((await page.locator("article").count()) === 1, "filter kategori menyaring");

  await page.goto(`${base}/produk`, { waitUntil: "networkidle" });
  await page.getByLabel("Urutkan produk").selectOption("price-asc");
  await page.waitForURL(/urut=price-asc/);
  const firstPrice = await page.locator("article").first().innerText();
  assert(firstPrice.includes("25.000"), "urutan harga termurah di depan");
  pass("Filter kategori dan sorting berfungsi");

  // 3. Detail produk + keranjang
  await page.goto(`${base}/produk/kaos-bakti-2026`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Tambah jumlah" }).click();
  await page.getByRole("button", { name: "Tambah ke keranjang" }).click();
  await page.getByRole("link", { name: /Lihat keranjang/ }).click();
  await page.waitForURL("**/keranjang");

  const cartItem = page.getByRole("listitem").filter({ hasText: "Kaos Bakti 2026" }).first();
  assert(await cartItem.isVisible(), "produk masuk keranjang");
  assert(await cartItem.getByText("190.000").isVisible(), "subtotal 2× harga benar");
  pass("Tambah ke keranjang + stepper jumlah");

  // persisten setelah reload (localStorage)
  await page.reload({ waitUntil: "networkidle" });
  assert(
    await page.getByRole("listitem").filter({ hasText: "Kaos Bakti 2026" }).first().isVisible(),
    "keranjang bertahan setelah reload",
  );
  pass("Keranjang tersimpan di localStorage");

  // kurangi jumlah
  await page.getByRole("button", { name: "Kurangi jumlah" }).click();
  assert(
    await page
      .getByRole("listitem")
      .filter({ hasText: "Kaos Bakti 2026" })
      .first()
      .locator("span.tabular")
      .last()
      .getByText("95.000")
      .isVisible(),
    "subtotal turun setelah dikurangi",
  );
  pass("Ubah jumlah di keranjang");

  // 4. Checkout: validasi server, lalu pesanan valid
  await page.getByRole("link", { name: /Lanjut ke checkout/ }).click();
  await page.waitForURL(/checkout/);
  await page.getByLabel("Nama lengkap").fill("Rani Peserta");
  await page.getByLabel("Nomor WhatsApp").fill("123");
  await page.getByRole("button", { name: /Buat pesanan/ }).click();
  await page
    .getByText(/nomor WhatsApp Indonesia yang valid/i)
    .first()
    .waitFor({ timeout: 5000 });
  assert(true, "validasi nomor telepon dari server tampil");
  pass("Validasi checkout menolak nomor tidak valid");

  await page.getByLabel("Nomor WhatsApp").fill("081234567890");
  await page.getByLabel("Catatan pesanan").fill("Ukuran L, ambil Jumat");
  await page.getByRole("button", { name: /Buat pesanan/ }).click();
  await page.waitForURL(/\/pembayaran\/ORD-/, { timeout: 15000 });
  pass("Pesanan dibuat dan diarahkan ke halaman pembayaran");

  const paymentUrl = new URL(page.url());
  const orderNumber = paymentUrl.pathname.split("/").pop();
  const token = paymentUrl.searchParams.get("token");
  assert(orderNumber?.startsWith("ORD-"), "nomor pesanan memakai format ORD-");
  assert(token && token.length >= 16, "token akses tersedia");

  // 5. Halaman pembayaran: QRIS asli tampil utuh
  const qris = page.getByAltText(/QRIS resmi panitia/);
  await qris.waitFor();
  const qrisInfo = await qris.evaluate((img) => ({
    complete: img.complete,
    width: img.naturalWidth,
    height: img.naturalHeight,
  }));
  assert(qrisInfo.complete && qrisInfo.width > 1000, "gambar QRIS asli termuat");
  assert(
    qrisInfo.width === 1129 && qrisInfo.height === 1600,
    `QRIS tidak dipotong/diubah (${qrisInfo.width}×${qrisInfo.height})`,
  );
  assert(await page.getByText(/TOKO DIDAH/).first().isVisible(), "nama merchant tampil");
  assert(await page.getByText(/95\.000/).first().isVisible(), "total pembayaran tampil");
  pass("Halaman pembayaran: QRIS asli utuh + nominal");

  const waHref = await page.getByRole("link", { name: /Konfirmasi via WhatsApp/ }).getAttribute("href");
  assert(waHref?.startsWith("https://wa.me/6281234567890?text="), "tautan WhatsApp berformat wa.me");
  assert(decodeURIComponent(waHref).includes(orderNumber), "pesan WhatsApp memuat nomor order");
  pass("Tombol WhatsApp dengan pesan ter-encode");

  // 6. Upload bukti pembayaran
  await page.setInputFiles("#proof", proofPath);
  await page.getByRole("button", { name: /Kirim bukti/ }).click();
  await page.waitForSelector("text=Bukti pembayaran diterima", { timeout: 15000 });
  assert(
    await page.getByText("Menunggu verifikasi").first().isVisible(),
    "status berubah menjadi menunggu verifikasi",
  );
  pass("Upload bukti pembayaran → status WAITING_VERIFICATION");

  // 7. Tracking dengan token benar
  await page.goto(`${base}/lacak`, { waitUntil: "networkidle" });
  await page.getByLabel("Nomor pesanan").fill(orderNumber);
  await page.getByLabel("Token pesanan").fill(token);
  await page.getByRole("button", { name: /Cek status/ }).click();
  await page.waitForURL(new RegExp(`/pesanan/${orderNumber}`));
  assert(await page.getByText("Progres pesanan").isVisible(), "halaman status terbuka");
  assert(await page.getByText(/Bukti terunggah/).isVisible(), "bukti terlihat di status");
  pass("Tracking pesanan dengan token");

  // 8. Tracking dengan token salah ditolak
  const wrong = await context.newPage();
  await wrong.goto(`${base}/lacak`, { waitUntil: "networkidle" });
  await wrong.getByLabel("Nomor pesanan").fill(orderNumber);
  await wrong.getByLabel("Token pesanan").fill("token-palsu-1234567890");
  await wrong.getByRole("button", { name: /Cek status/ }).click();
  await wrong.waitForSelector("[role=alert]");
  assert(
    await wrong.getByText(/tidak cocok/i).isVisible(),
    "token salah ditolak dengan pesan umum",
  );
  await wrong.close();
  pass("Akses pesanan tanpa token yang benar ditolak");

  // 9. Akses langsung tanpa token → 404
  const noToken = await context.newPage();
  const response = await noToken.goto(`${base}/pesanan/${orderNumber}`);
  assert(response.status() === 404, `halaman status tanpa token = 404 (${response.status()})`);
  await noToken.close();
  pass("Halaman pesanan tidak bisa dibuka hanya dengan nomor order");

  // 10. Stok berkurang setelah pesanan
  await page.goto(`${base}/produk/kaos-bakti-2026`, { waitUntil: "networkidle" });
  assert(
    (await page.locator("text=/Stok 41|Sisa 41/").count()) > 0,
    "stok kaos berkurang dari 42 menjadi 41",
  );
  pass("Stok berkurang sesuai jumlah yang dipesan");

  // 11. Mobile: tidak ada scroll horizontal
  for (const path of ["/", "/produk", "/keranjang", "/checkout", "/lacak"]) {
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    assert(overflow <= 1, `${path} tidak overflow horizontal (${overflow}px)`);
  }
  pass("Semua halaman utama rapi di lebar 390px");

  // 12. Desktop screenshot untuk review visual
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const deskPage = await desktop.newPage();
  await deskPage.goto(base, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: join(shots, "home-desktop.png"), fullPage: true });
  await deskPage.goto(`${base}/produk`, { waitUntil: "networkidle" });
  await deskPage.screenshot({ path: join(shots, "katalog-desktop.png"), fullPage: true });
  await desktop.close();
  pass(`Screenshot tersimpan di ${shots}`);

  assert(errors.length === 0, `tidak ada error console: ${errors.slice(0, 3).join(" | ")}`);
  pass("Tidak ada error di console browser");

  console.log("\nSemua langkah lulus.");
} catch (error) {
  console.error("\n✗ GAGAL:", error.message);
  await page.screenshot({ path: join(shots, "failure.png"), fullPage: true });
  console.error(`Screenshot kegagalan: ${join(shots, "failure.png")}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
