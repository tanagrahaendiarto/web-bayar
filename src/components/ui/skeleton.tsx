import { cn } from "@/lib/utils";

/** Placeholder abu saat data dimuat (hindari layout shift: beri tinggi/lebar). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("animate-pulse rounded-md bg-muted", className)}
    />
  );
}
