import { PackageOpen, ShoppingBag } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/field-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/lib/utils";

/**
 * Halaman bantu selama pengembangan: semua primitive di satu tempat.
 * Aman di-deploy (tidak ada data), hapus saja kalau sudah tidak dipakai.
 */
export default function StyleGuidePage() {
  return (
    <main className="container-page space-y-12 py-12">
      <header>
        <p className="text-sm font-medium text-primary">Design system</p>
        <h1 className="mt-2 text-4xl font-semibold md:text-5xl">KARSA</h1>
        <p className="mt-3 max-w-lg text-muted-foreground">
          Hijau utama untuk kepercayaan, oranye aksi hanya untuk CTA pembelian.
          Tenang: Merriweather Sans untuk judul, Poppins untuk teks, Spline Sans
          Mono untuk angka nominal &amp; kode.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Warna</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Ink", "bg-ink"],
            ["Primary", "bg-primary"],
            ["Accent", "bg-accent"],
            ["Success", "bg-success"],
            ["Warning", "bg-warning"],
            ["Danger", "bg-danger"],
            ["Surface", "bg-surface border border-border"],
            ["Paper", "bg-paper border border-border"],
          ].map(([label, className]) => (
            <div key={label} className="space-y-1.5">
              <div className={`h-16 rounded-md ${className}`} />
              <p className="text-xs font-medium">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Tipografi</h2>
        <div className="space-y-2 rounded-lg border border-border bg-surface p-6">
          <p className="font-[family-name:var(--font-display)] text-4xl font-semibold">
            Tenang &amp; teguh
          </p>
          <p className="text-lg">
            Merriweather Sans untuk judul; Poppins untuk teks. Harga selalu pakai
            angka rata kolom:{" "}
            <span className="tabular font-semibold">{formatRupiah(125000)}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Teks pendukung 14px, kontras tetap ≥ 4.5:1.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Tombol</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <ShoppingBag className="size-4" aria-hidden /> Beli sekarang
          </Button>
          <Button variant="secondary">Lihat semua produk</Button>
          <Button variant="ghost">Batalkan</Button>
          <Button variant="danger">Tolak pembayaran</Button>
          <Button disabled>Memproses…</Button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Form</h2>
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap" htmlFor="sg-name" required>
              <Input id="sg-name" placeholder="Nama sesuai identitas" />
            </Field>
            <Field
              label="Nomor WhatsApp"
              htmlFor="sg-phone"
              hint="Contoh: 081234567890"
              error="Nomor WhatsApp tidak valid"
              required
            >
              <Input id="sg-phone" aria-invalid defaultValue="123" />
            </Field>
            <Field label="Metode" htmlFor="sg-method">
              <Select id="sg-method" defaultValue="pickup">
                <option value="pickup">Ambil di kampus</option>
                <option value="delivery">Dikirim</option>
              </Select>
            </Field>
            <Field label="Catatan" htmlFor="sg-note">
              <Textarea id="sg-note" placeholder="Opsional" />
            </Field>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Status & pesan</h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Menunggu bayar</Badge>
          <Badge tone="accent">Menunggu verifikasi</Badge>
          <Badge tone="success">Lunas</Badge>
          <Badge tone="danger">Ditolak</Badge>
          <Badge tone="primary">Diproses</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="info" title="Pembayaran via QRIS">
            Scan QRIS, lalu unggah bukti pembayaran.
          </Alert>
          <Alert tone="success" title="Pembayaran diterima">
            Pesanan akan segera diproses panitia.
          </Alert>
          <Alert tone="warning" title="Segera dibayar">
            Pesanan dibatalkan otomatis jika belum dibayar.
          </Alert>
          <Alert tone="danger" title="Bukti tidak terbaca">
            Unggah ulang foto bukti pembayaran.
          </Alert>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Kartu</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
        <EmptyState
          icon={PackageOpen}
          title="Keranjang masih kosong"
          description="Pilih produk di katalog untuk mulai memesan."
          action={<Button size="sm">Lihat produk</Button>}
        />
      </section>
    </main>
  );
}
