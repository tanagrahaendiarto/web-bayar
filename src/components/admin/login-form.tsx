"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/field-controls";
import { createClient } from "@/lib/supabase/browser";

const loginError = (message: string) =>
  message === "Invalid login credentials"
    ? "Email atau kata sandi salah."
    : message === "Email not confirmed"
      ? "Email akun ini belum dikonfirmasi. Hubungi pemilik proyek."
      : "Gagal masuk. Coba lagi sebentar.";

/** Login admin: email + kata sandi. Tidak ada pendaftaran publik (signup mati). */
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setError(null);
        setPending(true);

        const formData = new FormData(event.currentTarget);
        const email = String(formData.get("email") ?? "").trim();
        const password = String(formData.get("password") ?? "");

        const { error: authError } = await createClient().auth.signInWithPassword({
          email,
          password,
        });

        if (authError) {
          setError(loginError(authError.message));
          setPending(false);
          return;
        }

        router.replace("/admin");
        router.refresh();
      }}
    >
      {error && (
        <Alert tone="danger" title="Tidak bisa masuk">
          {error}
        </Alert>
      )}

      <Field label="Email" htmlFor="email" required>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          disabled={pending}
        />
      </Field>

      <Field label="Kata sandi" htmlFor="password" required>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={pending}
        />
      </Field>

      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Masuk…
          </>
        ) : (
          "Masuk"
        )}
      </Button>
    </form>
  );
}
