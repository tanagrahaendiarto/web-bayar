import { MessageCircle } from "lucide-react";
import { getAdminWhatsApp } from "@/lib/site";
import { buildWhatsAppLink, buildWhatsAppMessage } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";

export function WhatsAppButton({
  order,
  className,
}: {
  order: Order;
  className?: string;
}) {
  const phone = getAdminWhatsApp();
  const message = buildWhatsAppMessage(order);

  if (!phone) {
    return (
      <p className={cn("text-xs text-muted-foreground", className)}>
        Nomor WhatsApp panitia belum diatur (variabel <code>ADMIN_WHATSAPP_NUMBER</code>).
      </p>
    );
  }

  return (
    <a
      href={buildWhatsAppLink(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-4 text-sm font-medium transition-colors hover:bg-muted",
        className,
      )}
    >
      <MessageCircle className="size-4 text-success" aria-hidden />
      Konfirmasi via WhatsApp
    </a>
  );
}
