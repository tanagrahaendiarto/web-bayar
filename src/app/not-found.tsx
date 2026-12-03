import { ArrowLeft, PackageX } from "lucide-react";
import Link from "next/link";
import { StoreText } from "@/components/layout/store-preferences";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="checkout-page flex min-h-[65dvh] flex-col items-start justify-center gap-4 pb-10">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <PackageX className="size-6" aria-hidden />
      </span>
      <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="missing.title" /></h1>
      <p className="max-w-md text-muted-foreground">
        <StoreText id="missing.hint" />
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link href="/produk" className={buttonStyles("brand", "md")}>
          <StoreText id="catalog.browse" />
        </Link>
        <Link href="/lacak" className={buttonStyles("secondary", "md")}>
          <ArrowLeft className="size-4" aria-hidden /> <StoreText id="nav.lacak" />
        </Link>
      </div>
    </main>
  );
}
