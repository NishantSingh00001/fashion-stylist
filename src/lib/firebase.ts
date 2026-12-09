import { initializeApp } from '@firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from '@firebase/auth'
import type { User } from '@firebase/auth'

/**
 * Firebase web config values are public identifiers, not secrets: access is enforced by Google's
 * authorized domains and by the server verifying every ID token. No service keys live here.
 */
const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

export const authConfigured = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId)
const auth = authConfigured ? getAuth(initializeApp(cfg)) : null

export function watchUser(cb: (u: User | null) => void): () => void {
  if (!auth) { cb(null); return () => {} }
  return onAuthStateChanged(auth, cb)
}
export const signInWithGoogle = () => (auth ? signInWithPopup(auth, new GoogleAuthProvider()) : Promise.reject(new Error('auth is not configured')))
export const signOutUser = () => (auth ? signOut(auth) : Promise.resolve())
export const idToken = () => auth?.currentUser?.getIdToken() ?? Promise.resolve(null)
