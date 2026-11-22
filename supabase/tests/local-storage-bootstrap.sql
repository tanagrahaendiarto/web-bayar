do $$
begin
  -- Di Supabase hosted `storage.objects` sudah ada → blok ini tidak jalan.
  if to_regclass('storage.objects') is null then
    if not exists (select 1 from pg_namespace where nspname = 'storage') then
      create schema storage;
    else
      -- Skema bawaan lokal dimiliki supabase_admin; migrasi butuh hak
      -- membuat objek di sini. Hanya terjadi pada bootstrap lokal ini.
      alter schema storage owner to current_user;
    end if;
    grant usage on schema storage to anon, authenticated;

    create table storage.buckets (
      id text primary key,
      name text not null,
      public boolean not null default false,
      file_size_limit bigint,
      allowed_mime_types text[],
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets (id),
      name text,
      owner uuid,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      last_accessed_at timestamptz not null default now(),
      metadata jsonb not null default '{}'::jsonb
    );
    alter table storage.objects enable row level security;
    grant select, insert on storage.objects to anon, authenticated;

    create function storage.foldername(name text) returns text[]
    language sql immutable as $fn$
      select regexp_split_to_array(name, '/')
    $fn$;
  end if;
end $$;;
