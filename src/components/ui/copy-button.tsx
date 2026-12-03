"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { cn } from "@/lib/utils";

export function CopyButton({
  value,
  labelKey = "copy.label",
  className,
}: {
  value: string;
  labelKey?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const t = useStoreCopy();
  const label = t(labelKey);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // Clipboard diblokir browser: teks tetap bisa diseleksi manual.
        }
      }}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary-soft",
        className,
      )}
      aria-label={`${label} ${value}`}
    >
      {copied ? (
        <Check className="size-3.5 text-success" aria-hidden />
      ) : (
        <Copy className="size-3.5" aria-hidden />
      )}
      {copied ? t("copy.done") : label}
    </button>
  );
}
