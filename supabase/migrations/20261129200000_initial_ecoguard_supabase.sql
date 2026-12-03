create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  role text not null default 'citizen'
    check (role in ('citizen', 'pilot', 'authority', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text not null default '',
  add column if not exists role text not null default 'citizen',
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check
      check (role in ('citizen', 'pilot', 'authority', 'admin'));
  end if;
end
$$;

create or replace function public.current_user_has_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = any (allowed_roles)
  );
$$;

revoke all on function public.current_user_has_role(text[]) from public, anon;
grant execute on function public.current_user_has_role(text[]) to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when excluded.full_name <> '' then excluded.full_name
          else public.profiles.full_name
        end,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.handle_new_auth_user();

insert into public.profiles (id, email, full_name)
select
  id,
  email,
  coalesce(raw_user_meta_data ->> 'full_name', '')
from auth.users
on conflict (id) do nothing;

create table if not exists public.authorities (
  id text primary key,
  name text not null,
  mandate text not null,
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.monitoring_areas (
  id text primary key,
  name text not null,
  latitude double precision,
  longitude double precision,
  zoom integer not null default 12,
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.detected_changes (
  id text primary key,
  monitoring_area_id text references public.monitoring_areas(id) on delete set null,
  legacy_id text,
  location_name text not null default '',
  disturbance_type text not null default '',
  risk_level text not null default 'Low'
    check (risk_level in ('Low', 'Medium', 'High')),
  observation_date date,
  latitude double precision,
  longitude double precision,
  confidence double precision
    check (confidence is null or (confidence >= 0 and confidence <= 1)),
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id text primary key default gen_random_uuid()::text,
  detection_id text references public.detected_changes(id) on delete set null,
  authority_id text references public.authorities(id) on delete set null,
  legacy_id text unique,
  status text not null default 'NEW'
    check (status in ('NEW', 'REVIEWED', 'ASSIGNED', 'FIELD_VERIFICATION', 'CONFIRMED', 'RESOLVED')),
  demo boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists alerts_created_at_idx on public.alerts (created_at desc);
create index if not exists detected_changes_area_idx on public.detected_changes (monitoring_area_id);

create table if not exists public.field_verifications (
  id uuid primary key default gen_random_uuid(),
  alert_id text not null references public.alerts(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  requested_by_email text,
  notes text not null default '',
  status text not null default 'REQUESTED'
    check (status in ('REQUESTED', 'SUBMITTED')),
  photo_bucket text,
  photo_path text,
  result text check (result is null or result in ('CONFIRMED_DISTURBANCE', 'NO_DISTURBANCE', 'INCONCLUSIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint field_verifications_photo_pair
    check ((photo_bucket is null) = (photo_path is null))
);

create index if not exists field_verifications_alert_idx
  on public.field_verifications (alert_id, created_at desc);
create index if not exists field_verifications_requester_idx
  on public.field_verifications (requested_by, created_at desc);

create table if not exists public.drone_images (
  id uuid primary key default gen_random_uuid(),
  capture_id uuid not null unique default gen_random_uuid(),
  captured_at timestamptz not null,
  device_id text not null check (length(device_id) between 1 and 80),
  storage_path text not null unique,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint drone_images_storage_path_matches_capture
    check (storage_path = uploaded_by::text || '/' || device_id || '/' || capture_id::text || '.jpg')
);

alter table public.drone_images
  add column if not exists capture_id uuid,
  add column if not exists captured_at timestamptz,
  add column if not exists device_id text,
  add column if not exists storage_path text,
  add column if not exists uploaded_by uuid references auth.users(id) on delete restrict,
  add column if not exists created_at timestamptz not null default now();

update public.drone_images
set capture_id = coalesce(capture_id, gen_random_uuid()),
    captured_at = coalesce(captured_at, created_at, now()),
    device_id = coalesce(nullif(device_id, ''), 'legacy-import')
where capture_id is null
   or captured_at is null
   or device_id is null;

do $$
begin
  if exists (select 1 from public.drone_images where storage_path is null or storage_path = '') then
    raise exception 'Existing drone_images rows require a valid storage_path before migration.';
  end if;
end
$$;

alter table public.drone_images
  alter column capture_id set not null,
  alter column captured_at set not null,
  alter column device_id set not null,
  alter column storage_path set not null;

create unique index if not exists drone_images_capture_id_uidx
  on public.drone_images (capture_id);
create unique index if not exists drone_images_storage_path_uidx
  on public.drone_images (storage_path);
create index if not exists drone_images_captured_at_idx
  on public.drone_images (captured_at desc);
create index if not exists drone_images_uploader_captured_idx
  on public.drone_images (uploaded_by, captured_at desc);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.drone_images'::regclass
      and conname = 'drone_images_uploaded_by_fkey'
  ) then
    alter table public.drone_images
      add constraint drone_images_uploaded_by_fkey
      foreign key (uploaded_by) references auth.users(id) on delete restrict not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.drone_images'::regclass
      and conname = 'drone_images_storage_path_matches_capture'
  ) then
    alter table public.drone_images
      add constraint drone_images_storage_path_matches_capture
      check (storage_path = uploaded_by::text || '/' || device_id || '/' || capture_id::text || '.jpg')
      not valid;
  end if;
end
$$;

create or replace function public.request_field_verification(
  p_alert_id text,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_id uuid := auth.uid();
  v_alert public.alerts%rowtype;
  v_verification_id uuid;
begin
  if v_auth_id is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;

  select * into v_alert
  from public.alerts
  where id = p_alert_id
  for update;

  if not found then
    raise exception 'Alert not found' using errcode = 'P0002';
  end if;
  if v_alert.status not in ('NEW', 'REVIEWED', 'ASSIGNED') then
    raise exception 'Alert cannot be sent for field verification from its current status'
      using errcode = '55000';
  end if;

  insert into public.field_verifications (
    alert_id, requested_by, requested_by_email, notes, status
  )
  values (
    v_alert.id,
    v_auth_id,
    (select email from auth.users where id = v_auth_id),
    left(trim(coalesce(p_notes, '')), 2000),
    'REQUESTED'
  )
  returning id into v_verification_id;

  update public.alerts
  set status = 'FIELD_VERIFICATION',
      updated_by = v_auth_id,
      updated_at = now()
  where id = v_alert.id;

  return jsonb_build_object(
    'verificationId', v_verification_id,
    'status', 'FIELD_VERIFICATION'
  );
end;
$$;

revoke all on function public.request_field_verification(text, text) from public, anon;
grant execute on function public.request_field_verification(text, text) to authenticated;

create or replace function public.submit_field_verification(
  p_verification_id uuid,
  p_photo_path text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_auth_id uuid := auth.uid();
  v_verification public.field_verifications%rowtype;
begin
  if v_auth_id is null then
    raise exception 'Sign in required' using errcode = '28000';
  end if;

  select * into v_verification
  from public.field_verifications
  where id = p_verification_id
  for update;

  if not found then
    raise exception 'Verification not found' using errcode = 'P0002';
  end if;
  if v_verification.requested_by <> v_auth_id
     and not public.current_user_has_role(array['authority', 'admin']) then
    raise exception 'Not allowed to submit this verification'
      using errcode = '42501';
  end if;
  if p_photo_path is not null
     and (p_photo_path !~ ('^' || v_auth_id::text || '/[A-Za-z0-9_-]{1,80}/[A-Za-z0-9_.-]+$')
          or p_photo_path like '%..%') then
    raise exception 'Invalid verification photo path' using errcode = '22023';
  end if;

  update public.field_verifications
  set photo_bucket = case when p_photo_path is null then photo_bucket else 'verification-evidence' end,
      photo_path = coalesce(p_photo_path, photo_path),
      notes = left(trim(coalesce(p_notes, notes)), 2000),
      status = 'SUBMITTED',
      updated_at = now()
  where id = p_verification_id;

  return jsonb_build_object('verificationId', p_verification_id, 'status', 'SUBMITTED');
end;
$$;

revoke all on function public.submit_field_verification(uuid, text, text) from public, anon;
grant execute on function public.submit_field_verification(uuid, text, text) to authenticated;

alter table public.profiles enable row level security;
alter table public.authorities enable row level security;
alter table public.monitoring_areas enable row level security;
alter table public.detected_changes enable row level security;
alter table public.alerts enable row level security;
alter table public.field_verifications enable row level security;
alter table public.drone_images enable row level security;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.current_user_has_role(array['admin']));

drop policy if exists "authorities_public_read" on public.authorities;
create policy "authorities_public_read"
  on public.authorities for select to anon, authenticated using (true);

drop policy if exists "monitoring_areas_public_read" on public.monitoring_areas;
create policy "monitoring_areas_public_read"
  on public.monitoring_areas for select to anon, authenticated using (true);

drop policy if exists "detected_changes_public_read" on public.detected_changes;
create policy "detected_changes_public_read"
  on public.detected_changes for select to anon, authenticated using (true);

drop policy if exists "alerts_public_read" on public.alerts;
create policy "alerts_public_read"
  on public.alerts for select to anon, authenticated using (true);

drop policy if exists "field_verifications_read_scoped" on public.field_verifications;
create policy "field_verifications_read_scoped"
  on public.field_verifications for select to authenticated
  using (
    requested_by = (select auth.uid())
    or public.current_user_has_role(array['authority', 'admin'])
  );

do $$
declare
  policy record;
begin
  for policy in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'drone_images'
  loop
    execute format('drop policy %I on public.drone_images', policy.policyname);
  end loop;
end
$$;
create policy "drone_images_read_scoped"
  on public.drone_images for select to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.current_user_has_role(array['authority', 'admin'])
  );

drop policy if exists "drone_images_insert_authorized_pilot" on public.drone_images;
create policy "drone_images_insert_authorized_pilot"
  on public.drone_images for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and public.current_user_has_role(array['pilot', 'admin'])
    and storage_path = uploaded_by::text || '/' || device_id || '/' || capture_id::text || '.jpg'
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('drone-images', 'drone-images', false, 20971520, array['image/jpeg'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verification-evidence', 'verification-evidence', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  policy record;
begin
  for policy in
    select policyname, qual, with_check
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        'public' = any (roles)
        or 'anon' = any (roles)
        or 'authenticated' = any (roles)
      )
      and coalesce(qual, '') not ilike '%bucket_id%'
      and coalesce(with_check, '') not ilike '%bucket_id%'
  loop
    raise exception
      'Review broad storage.objects policy "%" before migration; it may bypass drone-images authorization.',
      policy.policyname;
  end loop;

  for policy in
    select policyname
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%drone-images%'
        or coalesce(with_check, '') ilike '%drone-images%'
      )
  loop
    execute format('drop policy %I on storage.objects', policy.policyname);
  end loop;
end
$$;
create policy "drone_images_read_scoped"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'drone-images'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.current_user_has_role(array['authority', 'admin'])
    )
  );

drop policy if exists "drone_images_insert_authorized_pilot" on storage.objects;
create policy "drone_images_insert_authorized_pilot"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'drone-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_has_role(array['pilot', 'admin'])
    and name ~ ('^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,80}/[0-9a-f-]{36}\.jpg$')
  );

drop policy if exists "verification_evidence_read_scoped" on storage.objects;
create policy "verification_evidence_read_scoped"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.current_user_has_role(array['authority', 'admin'])
    )
  );

drop policy if exists "verification_evidence_insert_owner" on storage.objects;
create policy "verification_evidence_insert_owner"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verification-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

grant select on public.authorities, public.monitoring_areas,
  public.detected_changes, public.alerts to anon, authenticated;
grant select on public.profiles, public.field_verifications,
  public.drone_images to authenticated;
grant insert on public.drone_images to authenticated;
revoke all on public.drone_images from public, anon;
grant select, insert on public.drone_images to authenticated;

insert into public.authorities (id, name, mandate, demo) values
  ('forestry-commission', 'Forestry Commission / Forest Services Division', 'Forest-reserve protection and monitoring', false),
  ('minerals-commission', 'Minerals Commission', 'Mining regulation and compliance', false),
  ('epa', 'Environmental Protection Agency (EPA)', 'Environmental regulation and compliance', false),
  ('lands-commission', 'Lands Commission', 'Land information, surveying and mapping', false),
  ('naimos', 'NAIMOS', 'Coordination of operations against illegal mining', false)
on conflict (id) do nothing;

insert into public.monitoring_areas (id, name, latitude, longitude, zoom, demo) values
  ('oda-river', 'Oda River area', 6.321, -1.736, 12, true),
  ('apamprama', 'Apamprama Forest Reserve', 6.36, -1.83, 12, true),
  ('tano-offin', 'Tano Offin', 6.52, -2.02, 12, true),
  ('upper-wassaw', 'Upper Wassaw', 5.75, -2.08, 12, true)
on conflict (id) do nothing;

insert into public.detected_changes (
  id, monitoring_area_id, legacy_id, location_name, disturbance_type,
  risk_level, observation_date, latitude, longitude, confidence, demo
) values
  ('det-oda', 'oda-river', 'EG-001', 'Amansie South, Ashanti Region',
   'Vegetation loss / exposed soil', 'High', '2026-09-21', 6.321, -1.736, 0.82, true),
  ('det-prestea', 'oda-river', 'EG-002', 'Prestea-Huni Valley, Western Region',
   'Land-cover change', 'Medium', '2026-09-19', 5.535, -2.105, 0.64, true),
  ('det-atiwa', 'oda-river', 'EG-003', 'Atiwa, Eastern Region',
   'Possible vegetation disturbance', 'Low', '2026-09-17', 6.221, -0.566, 0.41, true)
on conflict (id) do nothing;

insert into public.alerts (id, detection_id, authority_id, legacy_id, status, demo, created_at) values
  ('alert-det-oda', 'det-oda', 'forestry-commission', 'EG-001', 'NEW', true, '2026-09-21T00:00:00Z'),
  ('alert-det-prestea', 'det-prestea', 'forestry-commission', 'EG-002', 'NEW', true, '2026-09-19T00:00:00Z'),
  ('alert-det-atiwa', 'det-atiwa', 'forestry-commission', 'EG-003', 'NEW', true, '2026-09-17T00:00:00Z')
on conflict (id) do nothing;
