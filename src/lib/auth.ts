import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AdminSession = {
  id: string;
  email: string | null;
  name: string;
};

/**
 * Sesi admin = user Supabase yang punya baris di `admin_users`.
 * `auth.getUser()` memvalidasi JWT ke server Auth; baris `admin_users`
 * adalah gerbang peran (bukan user_metadata yang bisa diubah user).
 *
 * RLS `admin_users_self_read` membuat user non-admin hanya melihat nol baris,
 * jadi fungsi ini tidak perlu service role.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: admin, error } = await supabase
    .from("admin_users")
    .select("name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[auth] admin_users:", error.message);
    return null;
  }
  if (!admin) return null;

  return { id: user.id, email: user.email ?? null, name: admin.name };
}

/**
 * Otorisasi sebenarnya untuk halaman & Server Action admin. Proxy hanya
 * melakukan cek optimistis; tanpa pemanggilan ini, cookie sesi palsu atau
 * akun non-admin tetap tidak bisa membuka data.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  return admin;
}
