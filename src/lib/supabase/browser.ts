"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Klien browser — dipakai HANYA untuk Auth admin (login/logout).
 * Data pesanan tetap lewat Server Action/RPC; token akses tidak pernah
 * disimpan di localStorage.
 */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
