import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Ritme vertikal halaman: 56px di HP, 88px di desktop. */
export function Section({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn("py-14 md:py-22", className)} {...props} />;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-xl">
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl font-semibold md:text-3xl">{title}</h2>
        {description && (
          <p className="mt-2 text-sm text-muted-foreground md:text-base">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
