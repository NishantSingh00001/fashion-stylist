# Closet setup (Firebase login, Supabase storage)

The closet works without any of this: signed-out users keep pieces on their own device. Do the steps below to turn on accounts.

## 1. Firebase (login only)
1. Create a project at console.firebase.google.com. Build > Authentication > Sign-in method > enable Google.
2. Authentication > Settings > Authorized domains: add your Vercel domain (and localhost for dev).
3. Project settings > Your apps > add a Web app. Copy the four values into `VITE_FIREBASE_*` in `.env` and in Vercel.
4. Set `FIREBASE_PROJECT_ID` (same project id) in Vercel. No service account key is needed: the server verifies tokens against Google's public keys.

## 2. Supabase (closet data)
1. Create a project at supabase.com. SQL editor: run `supabase/schema.sql`.
2. Settings > API: copy the project URL to `SUPABASE_URL` and the **service_role** key to `SUPABASE_SERVICE_ROLE_KEY`. Set both in Vercel only. Never put the service_role key in `src/` or any `VITE_` variable.

## How access is enforced
Browser sends a Firebase ID token to `/api/closet`. The server verifies it, takes the user id from the token, and filters every query by that id. The table has row level security on with no policies and no grants for the public roles, so the public Supabase key can read nothing.

## Not built yet
Photo upload (needs the upload route with size cap, MIME allowlist and magic-byte check), moving a device closet into an account on first sign-in, and a shared rate limiter (Redis or KV).
