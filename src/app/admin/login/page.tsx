import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/store-preferences";

export const metadata = {
  title: "Masuk admin",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <main lang="id" className="flex min-h-dvh items-center justify-center bg-paper px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-4 flex items-center justify-between">
          <Logo />
          <ThemeToggle langOverride="id" />
        </div>

        <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h1 className="text-[28px] font-bold">Masuk panitia</h1>
          <p className="mt-1 mb-6 text-sm text-muted-foreground">
            Khusus panitia. Tidak ada pendaftaran publik.
          </p>
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          <Link href="/" className="inline-flex items-center gap-2 hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Kembali ke toko
          </Link>
        </p>
      </div>
    </main>
  );
}
