import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Bakti Kampus — beranda">
      <span
        aria-hidden
        className="flex size-9 items-center justify-center rounded-md bg-ink font-[family-name:var(--font-display)] text-lg font-semibold text-accent"
      >
        B
      </span>
      <span className="leading-tight">
        <span className="block font-[family-name:var(--font-display)] text-base font-semibold tracking-tight">
          Bakti Kampus
        </span>
        <span className="block text-[11px] text-muted-foreground">Toko fundraising</span>
      </span>
    </Link>
  );
}
