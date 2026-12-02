# EcoGuard Web + Pilot Supabase Contract

## Project configuration

The repository does not currently contain a configured Supabase project. Set
these values after selecting or creating the shared project:

| Setting | Value |
|---|---|
| Project URL | `https://<project-ref>.supabase.co` |
| Project reference | `<project-ref>` |
| Browser/Android API key | Supabase anon or publishable key |
| Service-role key | **Never put in Vite, Android, Git, or a browser** |

Use the same project URL and client-safe public key in the Vercel project and
EcoGuard Pilot. The Android app also requires a signed-in Supabase Auth user.

## Shared drone imagery schema

### Storage

- Bucket ID: `drone-images`
- Visibility: private
- MIME type: `image/jpeg`
- Maximum object size: 20 MiB
- Object path: `<uploaded_by UUID>/<device_id>/<capture_id UUID>.jpg`
- Example: `32f...user-uuid.../drone-1/52f...capture-uuid....jpg`

The upload path is deterministic for the capture and signed-in uploader. Do not
store a public URL. The gallery asks Storage for an expiring signed URL after
the database row has passed its RLS read policy.

### Table

Table: `public.drone_images`

| Column | Type | Meaning |
|---|---|---|
| `id` | `uuid` | Row primary key |
| `capture_id` | `uuid` | Stable capture id; unique; used for retry idempotency |
| `captured_at` | `timestamptz` | Capture time in UTC |
| `device_id` | `text` | Sanitized EcoGuard Pilot device identifier |
| `storage_path` | `text` | Private object path in `drone-images` |
| `uploaded_by` | `uuid` | Supabase Auth user id of the pilot |
| `created_at` | `timestamptz` | Server-side row creation time |

## Drone wellbeing and pilot reports

Migration:

```text
supabase/migrations/20261202000000_drone_fleet_monitoring.sql
```

`public.drone_telemetry` is append-only. EcoGuard Pilot should send a row when
telemetry is received, including:

| Column | Type | Meaning |
|---|---|---|
| `device_id` | `text` | Stable, sanitized drone identifier |
| `reported_by` | `uuid` | Current Supabase Auth user id |
| `flight_mode` | `text` | Current mode reported by the aircraft |
| `battery_percent` | `smallint` | Battery level from 0 to 100 |
| `battery_voltage_volts` | `numeric` | Aircraft battery voltage in volts when reported |
| `gps_fix` | `boolean` | Whether the aircraft has a GPS fix |
| `signal_strength_percent` | `smallint` | Link strength from 0 to 100 |
| `latitude`, `longitude` | `double precision` | Optional aircraft position |
| `flight_seconds` | `integer` | Current flight duration in seconds |
| `reported_at` | `timestamptz` | Source telemetry time in UTC |

`public.drone_reports` stores pilot-submitted maintenance, flight, safety,
equipment, and other reports. `category` must be one of those values;
`severity` is `low`, `medium`, `high`, or `critical`; `status` begins as
`OPEN`. Pilots may insert their own telemetry and reports. They can read their
own records; `authority` and `admin` users can read the fleet. Only
`authority` and `admin` can update a report's status.

The web Mission Control page reads these tables directly, keeps only the
latest telemetry per device, marks telemetry older than two minutes as stale,
and polls every 15 seconds. It never fabricates sample drone health values.
The Drone Imagery page uses private signed URLs and paginates through captures
60 at a time.

## Authentication and permissions

- Web and Android accounts use Supabase Auth email/password sign-in.
- New accounts receive the `citizen` profile role.
- A trusted project owner/admin must set approved field pilots to role `pilot`.
- Only `pilot` and `admin` users can upload drone images.
- Pilot inserts must have `uploaded_by = auth.uid()` and the matching object
  path.
- Pilots can read their own image rows/objects. `authority` and `admin` users
  can read the full gallery.
- `anon` cannot read or write `drone_images` or objects in `drone-images`.
- The bucket is private. The web gallery uses short-lived signed URLs.
- Verification evidence uses the separate private `verification-evidence`
  bucket and owner/authority-scoped permissions.
- Do not create anonymous test policies or embed a service-role key.

## Upload and retry behavior

1. EcoGuard Pilot captures while video is live and saves a JPEG locally in
   `pending/` before any network request.
2. The operator signs in with an authorized Supabase Auth pilot account. The
   app protects access and refresh tokens with Android Keystore encryption.
3. The app uploads to the deterministic private object path with the session
   access token and public API key.
4. It inserts `capture_id`, `captured_at`, `device_id`, `storage_path`, and
   `uploaded_by` into `public.drone_images` with the same user token.
5. Storage duplicate responses are safe to retry. If the table reports a
   duplicate `capture_id`, the app queries the row and requires its uploader
   and object path to match before marking the capture synced.
6. Only after both Storage and Postgres succeed does the app move the local
   JPEG from `pending/` to `uploaded/`. It retains the local copy. Failures
   leave the image pending.
7. Auto-upload drains the pending queue. With auto-upload off, only explicitly
   checked photos are sent.

## Database migration and operator setup

Migration:

```text
supabase/migrations/20261129200000_initial_ecoguard_supabase.sql
supabase/migrations/20261202000000_drone_fleet_monitoring.sql
```

Before applying to an existing project:

1. Back up the project.
2. Inspect `public.drone_images`, the `drone-images` bucket, and all existing
   RLS policies. The migration replaces every table policy on `drone_images`
   and removes policies scoped to the `drone-images` bucket before installing
   its authorized policies. It stops if it finds an unscoped broad
   `storage.objects` policy, which must be reviewed and restricted before
   retrying the migration. Policies using complex conditions that mention
   `bucket_id` but not `drone-images` still require manual inspection.
3. Existing rows without `uploaded_by` are retained but are not shown to pilots
   or the gallery. If historical captures must remain accessible, verify their
   owner identity and assign the correct Supabase Auth UUID before deployment.
4. Apply both migrations in the listed order using Supabase CLI linked to the
   confirmed project, or paste each migration into the SQL Editor after review.
5. Create or import authorized accounts. For a trusted pilot, set role through
   the Supabase SQL Editor (replace the email):

   ```sql
   update public.profiles
   set role = 'pilot', updated_at = now()
   where id = (
     select id from auth.users
     where email = 'pilot@example.com'
   );
   ```

6. Set Vercel `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for Preview and
   Production. Set the same values in EcoGuard Pilot settings.
7. Add the deployed Vercel URL(s) to Supabase Auth's allowed site URL and
   redirect URLs. Enable Email provider and choose whether email confirmation
   is required.

This migration seeds the three clearly marked demonstration alerts and five
agency records. It does not import historical Firebase users, real alerts, or
private media. Supabase Auth cannot import Firebase passwords as reusable
passwords; existing users need a Supabase account/password reset and roles
must be assigned by an administrator.

## Vercel deployment

`vercel.json` configures the Vite build (`npm run build`, `dist`). The project
must be imported/linked to the user's Vercel account and the two public
Supabase environment variables configured before production deployment.

## Verification checklist

- [ ] Apply migration to the confirmed Supabase project.
- [ ] Confirm `drone-images` is private and no `anon` read/insert policy exists.
- [ ] Sign in as a `pilot`; verify one capture creates one Storage object and
      one row.
- [ ] Retry the same capture; verify object and row counts remain one.
- [ ] Sign in as an unrelated `citizen`; verify they cannot list or sign URLs
      for another pilot's capture.
- [ ] Sign in as an `authority` or `admin`; verify authorized gallery reads and
      signed image display.
- [ ] With auto-upload off, select one of two pending photos and verify only
      that photo syncs.
- [ ] Build and deploy through the linked Vercel project.

No live Supabase project or Vercel account is configured in this workspace, so
these live account, policy, and deployment checks require project-owner access.
The EcoGuard Pilot Android source is maintained separately at
`C:\Users\USER\Downloads\PixelPilot`. Its authenticated image uploader,
telemetry reporting, and pilot-report submission must be built and tested
against this contract before live transfers can be confirmed.
