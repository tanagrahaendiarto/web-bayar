import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/admin/login-form";

export const metadata = {
  title: "Masuk admin",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-semibold">
          <LockKeyhole className="size-5 text-primary" aria-hidden />
          KARSA <span className="text-muted-foreground">Admin</span>
        </Link>

        <div className="rounded-lg border border-border bg-surface p-6 shadow-card">
          <h1 className="text-xl font-semibold tracking-tight">Masuk panitia</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Khusus panitia. Tidak ada pendaftaran publik.
          </p>
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:text-ink">
            ← Kembali ke toko
          </Link>
        </p>
      </div>
    </div>
  );
}
