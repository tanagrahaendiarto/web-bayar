"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Klien browser — dipakai HANYA untuk Auth admin (login/logout).
 * Data pesanan tetap lewat Server Action/RPC; token akses tidak pernah
 * disimpan di localStorage.
 */
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabasePublishableKey);
}
