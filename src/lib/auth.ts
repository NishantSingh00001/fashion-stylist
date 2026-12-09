import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'

/**
 * The Supabase URL and anon key are public by design: the closet table has row level security on
 * with no policies and no grants, so this key can read and write nothing. Every closet request
 * goes through /api/closet, which verifies the session server side. No service key lives here.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const authConfigured = Boolean(url && anon)
const supabase = authConfigured ? createClient(url!, anon!, { auth: { persistSession: true, detectSessionInUrl: true } }) : null

export type { User }

export function watchUser(cb: (u: User | null) => void): () => void {
  if (!supabase) { cb(null); return () => {} }
  void supabase.auth.getSession().then(({ data }) => cb(data.session?.user ?? null))
  const { data } = supabase.auth.onAuthStateChange((_e, session) => cb(session?.user ?? null))
  return () => data.subscription.unsubscribe()
}

export const signInWithGoogle = async () => {
  if (!supabase) throw new Error('auth is not configured')
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
  if (error) throw error
}
export const signOutUser = async () => { await supabase?.auth.signOut() }
export const idToken = async () => (supabase ? (await supabase.auth.getSession()).data.session?.access_token ?? null : null)
