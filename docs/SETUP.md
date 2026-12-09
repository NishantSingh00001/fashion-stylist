# Closet setup (Supabase login and storage)

The closet works without any of this: signed-out users keep pieces on their own device. Do the steps below to turn on accounts.

## 1. Supabase project
1. Create a project at supabase.com. SQL editor: run `supabase/schema.sql`.
2. Authentication > Providers > Google: enable it. Create a Google OAuth client (Google Cloud Console > APIs and Services > Credentials), paste its client id and secret into Supabase, and add Supabase's callback URL shown on that page to the Google client's authorized redirect URIs.
3. Authentication > URL Configuration: set Site URL to your Vercel domain and add `http://localhost:5173` and `http://localhost:4173` to Redirect URLs for dev.

## 2. Environment variables
- Vercel (server only): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Settings > API > service_role). Never put the service_role key in `src/` or any `VITE_` variable.
- Vercel and local `.env` (public): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Settings > API > anon).

## How access is enforced
Browser sends its Supabase session token to `/api/closet`. The server asks Supabase's auth server who the token belongs to, then filters every query by that user id. The table has row level security on with no policies and no grants for the public roles, so the anon key can read nothing.

## Photos and links
Re-run `supabase/schema.sql` after pulling this change: it adds the photo and link columns and creates the private `closet-photos` bucket. Nothing else to configure.

## Not built yet
Moving a device closet into an account on first sign-in, and a shared rate limiter (Redis or KV).
