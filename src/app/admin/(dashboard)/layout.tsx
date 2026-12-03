import { Store } from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/logout-button";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/store-preferences";
import { requireAdmin } from "@/lib/auth";

export const metadata = {
  title: { default: "Dashboard", template: "%s — KARSA Admin" },
  robots: { index: false, follow: false },
};

/**
 * Layout = gerbang otorisasi admin. Proxy hanya cek optimistis; di sini
 * `getUser()` divalidasi ke Supabase dan peran dicek lewat `admin_users`.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <div lang="id" className="min-h-dvh bg-paper">
      <header className="border-b border-border bg-surface">
        <div className="container-page flex min-h-16 items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 items-center gap-3 sm:gap-6">
            <Logo href="/admin" />
            <span className="hidden rounded-full bg-primary-soft px-2 py-1 text-xs font-medium text-primary sm:inline">Panitia</span>
            <Link
              href="/"
              className="hidden items-center gap-1.5 text-sm text-muted-foreground hover:text-ink sm:flex"
            >
              <Store className="size-4" aria-hidden /> Lihat toko
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <span className="hidden text-sm text-muted-foreground md:inline">{admin.name}</span>
            <ThemeToggle langOverride="id" />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="container-page py-6 md:py-8">{children}</main>
    </div>
  );
}
