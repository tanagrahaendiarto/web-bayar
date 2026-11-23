import { LayoutDashboard, Store } from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "@/components/admin/logout-button";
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
    <div className="min-h-dvh bg-muted/30">
      <header className="border-b border-border bg-surface">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="flex items-center gap-2 font-semibold">
              <LayoutDashboard className="size-5 text-primary" aria-hidden />
              KARSA <span className="text-muted-foreground">Admin</span>
            </Link>
            <Link
              href="/"
              className="hidden items-center gap-1.5 text-sm text-muted-foreground hover:text-ink sm:flex"
            >
              <Store className="size-4" aria-hidden /> Lihat toko
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{admin.name}</span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="container-page py-8">{children}</main>
    </div>
  );
}
