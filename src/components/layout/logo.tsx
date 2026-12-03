import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-2" aria-label="KARSA">
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary font-display text-lg font-semibold text-on-primary"
      >
        K
      </span>
      <span className="leading-tight">
        <span className="block font-[family-name:var(--font-display)] text-base font-semibold tracking-tight">
          KARSA
          <span aria-hidden className="text-primary">.</span>
        </span>
      </span>
    </Link>
  );
}
