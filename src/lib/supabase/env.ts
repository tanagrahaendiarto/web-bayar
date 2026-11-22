/**
 * Kunci publik Supabase. Publishable key (`sb_publishable_…`) adalah format
 * baru; anon key (JWT) masih didukung untuk proyek lama. Keduanya AMAN
 * dikirim ke browser — keduanya tetap tunduk RLS. Service role tidak pernah
 * dipakai di sini.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";
