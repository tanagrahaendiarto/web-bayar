"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  disabled?: boolean;
  size?: "sm" | "md";
  label?: string;
};

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled,
  size = "md",
  label = "Jumlah",
}: Props) {
  const button =
    "inline-flex items-center justify-center text-ink transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40";
  const box = size === "sm" ? "size-9" : "size-11";

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center overflow-hidden rounded-md border border-border-strong bg-surface"
    >
      <button
        type="button"
        className={cn(button, box)}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Kurangi jumlah"
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <span
        aria-live="polite"
        className={cn("min-w-10 text-center text-sm font-medium tabular", size === "sm" && "min-w-8")}
      >
        {value}
      </span>
      <button
        type="button"
        className={cn(button, box)}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Tambah jumlah"
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
