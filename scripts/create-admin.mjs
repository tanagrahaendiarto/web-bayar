/**
 * Membuat / mereset akun admin lokal (dev only).
 *
 *   npm run admin:create                       # email default, sandi acak
 *   npm run admin:create -- email@karsa.local  # email lain, sandi acak
 *   ADMIN_PASSWORD=rahasia npm run admin:create
 *
 * Butuh service role HANYA untuk operasi seeding ini (Auth Admin API).
 * Aplikasi tetap tidak pernah memakai service role saat runtime.
 *
 * Catatan: `supabase db reset` menghapus auth.users, jadi jalankan ulang
 * skrip ini setelah reset.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const email = process.argv[2] ?? process.env.ADMIN_EMAIL ?? "admin@karsa.local";
const password = process.env.ADMIN_PASSWORD ?? randomBytes(12).toString("hex");

function localEnv() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    // Windows: "npx" adalah npx.cmd dan Node menolak spawn .cmd tanpa shell.
    shell: process.platform === "win32",
  });
  const read = (key) => {
    const match = out.match(new RegExp(`^${key}="?([^"\\n]+)"?$`, "m"));
    return match?.[1] ?? "";
  };
  return { url: read("API_URL"), key: read("SERVICE_ROLE_KEY") };
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || localEnv().url;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv().key;
if (!url || !serviceKey) {
  console.error("URL Supabase atau service role key tidak ditemukan. Jalankan `npx supabase start`.");
  process.exit(1);
}

const adminHeaders = {
  apikey: serviceKey,
  authorization: `Bearer ${serviceKey}`,
  "content-type": "application/json",
};

async function findUser() {
  const res = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: adminHeaders,
  });
  if (!res.ok) throw new Error(`daftar user gagal: HTTP ${res.status}`);
  const body = await res.json();
  return (body.users ?? []).find((user) => user.email?.toLowerCase() === email.toLowerCase());
}

let user = await findUser();

if (!user) {
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: "Panitia KARSA" },
    }),
  });
  if (!res.ok) throw new Error(`buat user gagal: HTTP ${res.status} ${await res.text()}`);
  user = await res.json();
  console.log("Akun Auth dibuat.");
} else {
  const res = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: "PUT",
    headers: adminHeaders,
    body: JSON.stringify({ password, email_confirm: true }),
  });
  if (!res.ok) throw new Error(`reset sandi gagal: HTTP ${res.status} ${await res.text()}`);
  console.log("Akun Auth sudah ada — sandi diperbarui.");
}

const grant = await fetch(`${url}/rest/v1/admin_users?on_conflict=user_id`, {
  method: "POST",
  headers: { ...adminHeaders, prefer: "resolution=merge-duplicates,return=representation" },
  body: JSON.stringify([{ user_id: user.id, name: "Panitia KARSA" }]),
});
if (!grant.ok) throw new Error(`gagal mendaftarkan admin_users: HTTP ${grant.status} ${await grant.text()}`);

console.log("\nAkun admin siap (local dev):");
console.log(`  email    : ${email}`);
console.log(`  password : ${password}`);
console.log("\nSimpan di pengelola sandi; reset kapan saja dengan skrip ini.");
