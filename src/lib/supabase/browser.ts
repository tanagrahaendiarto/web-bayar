"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Klien browser — dipakai untuk Auth admin dan upload bukti pembayaran.
 * Upload tunduk RLS bucket `payment-proofs`; kunci publishable/anon saja.
 * Data pesanan tetap lewat Server Action/RPC; token akses tidak pernah
 * disimpan di localStorage.
 */
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
