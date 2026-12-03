// Gate FASE 4.2 — satu perintah: node scripts/db-checks.mjs
// Butuh stack Supabase lokal hidup (npx supabase start).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Windows: "npx" adalah npx.cmd dan Node menolak spawn .cmd tanpa shell.
const win = process.platform === "win32";
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { cwd: root, encoding: "utf8", shell: win, ...opts });
const read = (rel) => readFileSync(path.join(root, rel), "utf8");

const status = run("npx", ["supabase", "status", "-o", "env"]);
const env = Object.fromEntries(
  [...status.matchAll(/^([A-Z_]+)="?([^"\n]*)"?$/gm)].map((m) => [m[1], m[2]])
);
assert.ok(env.API_URL && env.PUBLISHABLE_KEY, "stack Supabase lokal belum jalan");

const projectId = read("supabase/config.toml").match(/project_id\s*=\s*"([^"]+)"/)?.[1];
assert.ok(projectId, "project_id tidak ditemukan di config.toml");
const container = `supabase_db_${projectId}`;
const psql = (user, sql) =>
  run("docker", ["exec", "-i", container, "psql", "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A", "-U", user, "-d", "postgres"], { input: sql });

// Storage-api sering rusak di Docker Desktop. Skema storage tetap dibutuhkan
// oleh 0011; bootstrap minimal ini hanya jalan kalau belum ada (ponytail:
// upgrade path = storage-api sehat / Supabase hosted).
if (!psql("postgres", "select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='storage' and c.relname='buckets'").trim()) {
  psql("supabase_admin", read("supabase/tests/local-storage-bootstrap.sql"));
}
psql("supabase_admin", read("supabase/migrations/0011_storage.sql"));
psql("supabase_admin", read("supabase/migrations/0013_proof_upload_guards.sql"));
psql("postgres", read("supabase/tests/fase-4-2.sql"));
console.log("✓ SQL checks (seed, RLS, grants, RPC, storage)");

const advisors = run("npx", ["supabase", "db", "advisors"]);
const payload = advisors.trim().split("\n").reverse().find((l) => l.startsWith("{"));
assert.deepEqual(JSON.parse(payload).results, [], "db advisors masih punya temuan");
console.log("✓ db advisors bersih");

const headers = { apikey: env.PUBLISHABLE_KEY, Authorization: `Bearer ${env.PUBLISHABLE_KEY}` };
const api = (p, init) => fetch(new URL(p, env.API_URL), { ...init, headers: { ...headers, ...init?.headers } });

const products = await api("/rest/v1/products?select=slug");
assert.equal(products.status, 200, "anon harus bisa membaca products");

const orders = await api("/rest/v1/orders");
assert.ok([401, 403].includes(orders.status), `anon tidak boleh membaca orders (dapat ${orders.status})`);

const adminRpc = await api("/rest/v1/rpc/is_admin", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } });
assert.equal(adminRpc.status, 404, "helper private tidak boleh terekspos REST");

console.log("✓ REST anon: products 200, orders ditolak, rpc/private 404");
console.log("FASE 4.2 GATE: LULU");
