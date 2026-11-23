"use client";

import { Loader2, TimerOff } from "lucide-react";
import { useActionState } from "react";
import { adminExpireOrdersAction, type AdminActionState } from "@/actions/admin";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const initial: AdminActionState = { status: "idle" };

/** Idempoten: aman ditekan berkali-kali; hanya order lewat deadline yang disentuh. */
export function ExpireOrdersButton() {
  const [state, action, pending] = useActionState(adminExpireOrdersAction, initial);

  return (
    <div className="flex flex-col items-start gap-2">
      <form action={action}>
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> Memproses…
            </>
          ) : (
            <>
              <TimerOff className="size-4" aria-hidden /> Proses order kedaluwarsa
            </>
          )}
        </Button>
      </form>
      {state.status !== "idle" && (
        <Alert tone={state.status === "success" ? "success" : "danger"}>
          {state.message}
        </Alert>
      )}
    </div>
  );
}
