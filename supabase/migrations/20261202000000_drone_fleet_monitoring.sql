create table if not exists public.drone_telemetry (
  id uuid primary key default gen_random_uuid(),
  device_id text not null
    check (device_id ~ '^[A-Za-z0-9_-]{1,80}$'),
  reported_by uuid not null references auth.users(id) on delete restrict,
  flight_mode text not null default 'unknown'
    check (length(flight_mode) between 1 and 40),
  battery_percent smallint
    check (battery_percent is null or battery_percent between 0 and 100),
  battery_voltage_volts numeric
    check (battery_voltage_volts is null or battery_voltage_volts between 0 and 100),
  gps_fix boolean not null default false,
  signal_strength_percent smallint
    check (signal_strength_percent is null or signal_strength_percent between 0 and 100),
  latitude double precision,
  longitude double precision,
  flight_seconds integer
    check (flight_seconds is null or flight_seconds >= 0),
  reported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint drone_telemetry_coordinate_pair
    check ((latitude is null) = (longitude is null)),
  constraint drone_telemetry_latitude_range
    check (latitude is null or latitude between -90 and 90),
  constraint drone_telemetry_longitude_range
    check (longitude is null or longitude between -180 and 180)
);

create index if not exists drone_telemetry_device_reported_idx
  on public.drone_telemetry (device_id, reported_at desc);
create index if not exists drone_telemetry_owner_reported_idx
  on public.drone_telemetry (reported_by, reported_at desc);

create table if not exists public.drone_reports (
  id uuid primary key default gen_random_uuid(),
  device_id text not null
    check (device_id ~ '^[A-Za-z0-9_-]{1,80}$'),
  reported_by uuid not null references auth.users(id) on delete restrict,
  category text not null
    check (category in ('maintenance', 'flight', 'safety', 'equipment', 'other')),
  severity text not null default 'low'
    check (severity in ('low', 'medium', 'high', 'critical')),
  title text not null
    check (length(trim(title)) between 1 and 160),
  details text not null default ''
    check (length(details) <= 5000),
  status text not null default 'OPEN'
    check (status in ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists drone_reports_owner_created_idx
  on public.drone_reports (reported_by, created_at desc);
create index if not exists drone_reports_device_created_idx
  on public.drone_reports (device_id, created_at desc);

alter table public.drone_telemetry enable row level security;
alter table public.drone_reports enable row level security;

drop policy if exists "drone_telemetry_read_scoped" on public.drone_telemetry;
create policy "drone_telemetry_read_scoped"
  on public.drone_telemetry for select to authenticated
  using (
    reported_by = (select auth.uid())
    or public.current_user_has_role(array['authority', 'admin'])
  );

drop policy if exists "drone_telemetry_insert_authorized_pilot" on public.drone_telemetry;
create policy "drone_telemetry_insert_authorized_pilot"
  on public.drone_telemetry for insert to authenticated
  with check (
    reported_by = (select auth.uid())
    and public.current_user_has_role(array['pilot', 'admin'])
  );

drop policy if exists "drone_reports_read_scoped" on public.drone_reports;
create policy "drone_reports_read_scoped"
  on public.drone_reports for select to authenticated
  using (
    reported_by = (select auth.uid())
    or public.current_user_has_role(array['authority', 'admin'])
  );

drop policy if exists "drone_reports_insert_authorized_pilot" on public.drone_reports;
create policy "drone_reports_insert_authorized_pilot"
  on public.drone_reports for insert to authenticated
  with check (
    reported_by = (select auth.uid())
    and public.current_user_has_role(array['pilot', 'admin'])
  );

drop policy if exists "drone_reports_update_authority" on public.drone_reports;
create policy "drone_reports_update_authority"
  on public.drone_reports for update to authenticated
  using (public.current_user_has_role(array['authority', 'admin']))
  with check (public.current_user_has_role(array['authority', 'admin']));

revoke all on public.drone_telemetry, public.drone_reports from public, anon;
grant select, insert on public.drone_telemetry to authenticated;
grant select, insert on public.drone_reports to authenticated;
grant update (status) on public.drone_reports to authenticated;
