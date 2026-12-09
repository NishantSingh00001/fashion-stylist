import { useCallback, useEffect, useState } from 'react'
import type { User } from '@/lib/auth'
import { SUBTYPES, validateGarment } from '@/engine'
import type { Garment, Subtype } from '@/engine'
import { idToken, signInWithGoogle, signOutUser, watchUser } from './auth'
import type { PreparedPhoto } from './photo'

const LOCAL_KEY = 'atelier.closet.v1'
const LOCAL_MAX = 60

export interface NewPiece { name: string; subtype: Subtype; color: string; sourceUrl?: string; photo?: PreparedPhoto }

export interface LinkGuess {
  name: string | null; brand: string | null; subtype: Subtype | null; color: string | null; colorName: string | null; sourceUrl: string
}

const THUMB = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/
const httpsOnly = (v: unknown) => {
  if (typeof v !== 'string' || v.length > 500) return false
  try { return new URL(v).protocol === 'https:' } catch { return false }
}
/** Device items come from storage the user (or a script) can edit, so check every extra field too. */
const localOk = (g: Garment) =>
  validateGarment(g).length === 0 &&
  (g.imageUrl === undefined || (g.imageUrl.length < 120_000 && THUMB.test(g.imageUrl))) &&
  (g.sourceUrl === undefined || httpsOnly(g.sourceUrl))
export type Availability = NonNullable<Garment['availability']>

/** Local items are untrusted on load: anything that does not validate is dropped. */
function readLocal(): Garment[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]')
    return Array.isArray(raw) ? (raw as Garment[]).filter(localOk).slice(0, LOCAL_MAX) : []
  } catch { return [] }
}
function writeLocal(items: Garment[]): boolean {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(items)); return true } catch { return false }
}

async function api(method: string, path = '', body?: unknown, route = 'closet'): Promise<Response> {
  const token = await idToken()
  return fetch(`/api/${route}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

const errorOf = async (r: Response, fallback: string) =>
  ((await r.json().catch(() => ({}))) as { error?: string }).error ?? fallback

/** Asks the server to read a product page. Works signed in or out. */
export async function lookupLink(url: string): Promise<LinkGuess> {
  const r = await api('POST', '', { url }, 'closet-link')
  if (!r.ok) throw new Error(await errorOf(r, 'Could not read that link.'))
  return (await r.json()) as LinkGuess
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
        ...(p.photo ? { imageUrl: p.photo.thumb } : {}), ...(p.sourceUrl ? { sourceUrl: p.sourceUrl } : {}),
      }
      if (!localOk(g)) { setError('That piece is not valid.'); return }
      const next = [g, ...items]
      if (!writeLocal(next)) { setError('This device is out of space for photos. Sign in to store more.'); return }
      setItems(next); return
    }
    const r = await api('POST', '', { name: p.name, subtype: p.subtype, color: p.color, sourceUrl: p.sourceUrl })
    if (!r.ok) { setError(await errorOf(r, 'Could not save that piece.')); return }
    let { item } = (await r.json()) as { item: Garment }
    if (p.photo) {
      const token = await idToken()
      const up = await fetch(`/api/closet-photo?id=${encodeURIComponent(item.id)}`, {
        method: 'POST', body: p.photo.upload,
        headers: { 'content-type': 'image/jpeg', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      })
      if (up.ok) item = { ...item, imageUrl: ((await up.json()) as { imageUrl: string | null }).imageUrl ?? undefined }
      else setError(`Saved the piece, but the photo did not upload: ${await errorOf(up, 'upload failed')}.`)
    }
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
