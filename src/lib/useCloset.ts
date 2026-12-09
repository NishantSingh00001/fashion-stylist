import { useCallback, useEffect, useState } from 'react'
import type { User } from '@firebase/auth'
import { SUBTYPES, validateGarment } from '@/engine'
import type { Garment, Subtype } from '@/engine'
import { idToken, signInWithGoogle, signOutUser, watchUser } from './firebase'

const LOCAL_KEY = 'atelier.closet.v1'
const LOCAL_MAX = 60

export interface NewPiece { name: string; subtype: Subtype; color: string }
export type Availability = NonNullable<Garment['availability']>

/** Local items are untrusted on load: anything that does not validate is dropped. */
function readLocal(): Garment[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((g) => validateGarment(g).length === 0).slice(0, LOCAL_MAX) : []
  } catch { return [] }
}
function writeLocal(items: Garment[]) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(items)) } catch { /* storage unavailable */ }
}

async function api(method: string, path = '', body?: unknown): Promise<Response> {
  const token = await idToken()
  return fetch(`/api/closet${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

/** Closet on the device when signed out, in the user's account when signed in. */
export function useCloset() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [items, setItems] = useState<Garment[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => watchUser((u) => { setUser(u); setReady(true) }), [])

  useEffect(() => {
    if (!ready) return
    let live = true
    setError(null)
    if (!user) { setItems(readLocal()); return }
    api('GET').then(async (r) => {
      if (!r.ok) throw new Error('Could not load your closet.')
      const data = (await r.json()) as { items: Garment[] }
      if (live) setItems(data.items.filter((g) => validateGarment(g).length === 0))
    }).catch((e: Error) => live && setError(e.message))
    return () => { live = false }
  }, [user, ready])

  const add = useCallback(async (p: NewPiece) => {
    setError(null)
    if (!user) {
      if (items.length >= LOCAL_MAX) { setError('Your device closet is full. Sign in to store more.'); return }
      const g: Garment = {
        id: crypto.randomUUID(), name: p.name.trim().slice(0, 80), category: SUBTYPES[p.subtype].category, subtype: p.subtype,
        color: p.color, pattern: 'solid', fit: 'regular', owned: true,
      }
      if (validateGarment(g).length) { setError('That piece is not valid.'); return }
      const next = [g, ...items]; setItems(next); writeLocal(next); return
    }
    const r = await api('POST', '', p)
    if (!r.ok) { setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not save that piece.'); return }
    const { item } = (await r.json()) as { item: Garment }
    setItems((cur) => [item, ...cur])
  }, [user, items])

  const remove = useCallback(async (id: string) => {
    setError(null)
    if (!user) { const next = items.filter((g) => g.id !== id); setItems(next); writeLocal(next); return }
    const r = await api('DELETE', `?id=${encodeURIComponent(id)}`)
    if (!r.ok) { setError('Could not remove that piece.'); return }
    setItems((cur) => cur.filter((g) => g.id !== id))
  }, [user, items])

  const setAvailability = useCallback(async (id: string, availability: Availability) => {
    setError(null)
    if (!user) {
      const next = items.map((g) => (g.id === id ? { ...g, availability } : g)); setItems(next); writeLocal(next); return
    }
    const r = await api('PATCH', '', { id, availability })
    if (!r.ok) { setError('Could not update that piece.'); return }
    const { item } = (await r.json()) as { item: Garment }
    setItems((cur) => cur.map((g) => (g.id === id ? item : g)))
  }, [user, items])

  return { items, user, error, add, remove, setAvailability, signIn: signInWithGoogle, signOut: signOutUser }
}
