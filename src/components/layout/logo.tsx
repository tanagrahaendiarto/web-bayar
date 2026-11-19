import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="KARSA — beranda">
      <span
        aria-hidden
        className="flex size-9 items-center justify-center rounded-md bg-primary font-[family-name:var(--font-display)] text-lg font-semibold text-accent"
      >
        K
      </span>
      <span className="leading-tight">
        <span className="block font-[family-name:var(--font-display)] text-base font-semibold tracking-tight">
          KARSA
          <span aria-hidden className="text-accent">.</span>
        </span>
        <span className="block text-[11px] text-muted-foreground">
          Setiap pembelian punya tujuan
        </span>
      </span>
    </Link>
  );
}
