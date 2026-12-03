import Link from "next/link";
import { StoreText } from "@/components/layout/store-preferences";
import { TrackOrderForm } from "@/components/order/track-order-form";

export const metadata = { title: "Lacak pesanan" };

export default function TrackPage() {
  return (
    <div className="checkout-page">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="track.title" /></h1>
        <p className="mt-2 text-muted-foreground"><StoreText id="track.intro" /></p>
      </header>
      <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <TrackOrderForm />
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-primary"><StoreText id="track.lost" /></summary>
        <p className="mt-2 text-muted-foreground"><StoreText id="track.lostHint" /></p>
      </details>
      <Link href="/produk" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
        <StoreText id="catalog.browse" />
      </Link>
    </div>
  );
}
