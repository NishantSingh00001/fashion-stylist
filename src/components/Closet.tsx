import { useRef, useState } from 'react'
import { clsx } from 'clsx'
import { SUBTYPES } from '@/engine'
import type { Garment, Subtype } from '@/engine'
import { COLORS, PIECE_GROUPS, subtypeLabel } from '@/lib/options'
import { Reveal, RollText } from '@/lib/motion'
import { authConfigured } from '@/lib/auth'
import { preparePhoto } from '@/lib/photo'
import type { PreparedPhoto } from '@/lib/photo'
import { lookupLink } from '@/lib/useCloset'
import type { Availability, useCloset } from '@/lib/useCloset'
import { FlatLay } from './FlatLay'

type ClosetApi = ReturnType<typeof useCloset>

const STATES: { id: Availability; label: string }[] = [
  { id: 'available', label: 'Ready to wear' },
  { id: 'laundry', label: 'In the wash' },
  { id: 'tailoring', label: 'At the tailor' },
  { id: 'lost', label: 'Lost' },
]

const field = 'h-10 rounded-lg border border-line bg-white/60 px-3 text-sm'
const ghost = 'group inline-flex h-10 cursor-pointer items-center rounded-lg border border-ink/80 px-4 text-sm'

export function Closet({ closet }: { closet: ClosetApi }) {
  const { items, user, error, add, remove, setAvailability, signIn, signOut } = closet
  const [subtype, setSubtype] = useState<Subtype>('tshirt')
  const [color, setColor] = useState(COLORS[1].hex)
  const [name, setName] = useState('')
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null)
  const [link, setLink] = useState('')
  const [sourceUrl, setSourceUrl] = useState<string | undefined>()
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState<null | 'photo' | 'link' | 'save'>(null)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)

  const named = COLORS.find((c) => c.hex === color)
  const placeholder = `${named?.name ?? ''} ${subtypeLabel(subtype)}`.trim()

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy('photo'); setNote(null)
    try {
      const p = await preparePhoto(file)
      setPhoto(p); setColor(p.color)
      setNote('Colour picked from the photo. Choose the piece type, then add it.')
    } catch (e) { setNote((e as Error).message) }
    setBusy(null)
  }

  const onLink = async () => {
    if (!link.trim()) return
    setBusy('link'); setNote(null)
    try {
      const g = await lookupLink(link.trim())
      if (g.subtype) setSubtype(g.subtype)
      if (g.color) setColor(g.color)
      if (g.name) setName(g.name.slice(0, 80))
      setSourceUrl(g.sourceUrl)
      const missing = [!g.subtype && 'type', !g.color && 'colour'].filter(Boolean)
      setNote(missing.length ? `Read the product. Check the ${missing.join(' and ')} below, then add it.` : 'Read the product. Check the details, then add it.')
    } catch (e) { setNote(`${(e as Error).message.replace(/\.$/, "")}. Fill in the type and colour yourself.`) }
    setBusy(null)
  }

  const submit = async () => {
    setBusy('save')
    await add({ subtype, color, name: name.trim() || placeholder, ...(photo ? { photo } : {}), ...(sourceUrl ? { sourceUrl } : {}) })
    setName(''); setPhoto(null); setLink(''); setSourceUrl(undefined); setNote(null)
    setBusy(null)
  }

  const swatches = named ? COLORS : [...COLORS, { name: 'From photo', hex: color }]

  return (
    <section id="closet" className="mx-auto max-w-6xl px-6 pb-28 sm:px-10">
      <Reveal className="max-w-2xl text-4xl leading-tight sm:text-5xl">Add what you own. Outfits start from it.</Reveal>
      <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-ink-soft">
        {user ? (
          <>
            <span>Saved to your account{user.email ? `, ${user.email}` : ''}.</span>
            <button type="button" onClick={() => void signOut()} className="group text-ink underline underline-offset-4"><RollText text="Sign out" /></button>
          </>
        ) : (
          <>
            <span>Saved on this device only.</span>
            {authConfigured && (
              <button type="button" onClick={() => void signIn()} className="group text-ink underline underline-offset-4">
                <RollText text="Sign in with Google to keep it across devices" />
              </button>
            )}
          </>
        )}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-sm text-ink-soft">Start from a photo</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => camera.current?.click()} className={ghost}><RollText text="Take a photo" /></button>
              <button type="button" onClick={() => gallery.current?.click()} className={ghost}><RollText text="Choose from gallery" /></button>
            </div>
            <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden
              onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
            <input ref={gallery} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden
              onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div>
            <label htmlFor="c-link" className="mb-2 block text-sm text-ink-soft">Or paste a product link</label>
            <div className="flex gap-2">
              <input id="c-link" type="url" inputMode="url" value={link} maxLength={500} onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void onLink() } }}
                placeholder="https://" className={clsx(field, 'min-w-0 flex-1')} />
              <button type="button" onClick={() => void onLink()} disabled={busy === 'link'} className={clsx(ghost, 'shrink-0 disabled:opacity-60')}>
                <RollText text={busy === 'link' ? 'Reading' : 'Read link'} />
              </button>
            </div>
          </div>
          <div className="aspect-square w-40 overflow-hidden rounded-xl bg-surface">
            {photo
              ? <img src={photo.thumb} alt="Photo of the piece you are adding" className="size-full object-cover" />
              : <div className="p-4"><FlatLay garment={{ id: 'preview', name: placeholder, subtype, category: SUBTYPES[subtype].category, color, pattern: 'solid', fit: 'regular', owned: true }} className="aspect-square w-full" /></div>}
          </div>
          {photo && <button type="button" onClick={() => setPhoto(null)} className="text-xs text-ink-soft underline underline-offset-4">Remove photo</button>}
        </div>

        <form className="flex flex-wrap content-start items-end gap-x-6 gap-y-5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <div>
            <label htmlFor="c-type" className="mb-1 block text-sm text-ink-soft">Piece</label>
            <select id="c-type" value={subtype} onChange={(e) => setSubtype(e.target.value as Subtype)} className={clsx(field, 'min-w-44')}>
              {PIECE_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((s) => <option key={s} value={s}>{subtypeLabel(s)}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <span className="mb-1 block text-sm text-ink-soft">Colour</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {swatches.map((c) => (
                <button key={c.hex + c.name} type="button" role="radio" aria-checked={color === c.hex} aria-label={c.name} title={c.name}
                  onClick={() => setColor(c.hex)} style={{ backgroundColor: c.hex }}
                  className={clsx('size-8 rounded-full border border-ink/20 outline-offset-2', color === c.hex && 'outline outline-2 outline-ink')} />
              ))}
            </div>
          </div>
          <div className="w-full sm:w-auto">
            <label htmlFor="c-name" className="mb-1 block text-sm text-ink-soft">Name, optional</label>
            <input id="c-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={placeholder} className={clsx(field, 'w-full sm:w-64')} />
          </div>
          <button type="submit" disabled={busy !== null} className="group inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm text-mist disabled:opacity-60">
            <RollText text={busy === 'save' ? 'Adding' : 'Add to closet'} />
          </button>
          {(note || sourceUrl) && (
            <p className="w-full text-sm text-ink-soft" aria-live="polite">
              {busy === 'photo' ? 'Reading the photo.' : note}
              {sourceUrl && <> Linked to {new URL(sourceUrl).hostname.replace(/^www\./, '')}.</>}
            </p>
          )}
        </form>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-oxblood">{error}</p>}

      {items.length === 0 ? (
        <p className="mt-12 border-t border-ink/15 pt-8 text-ink-soft">Your closet is empty. Add a piece above and the stylist will build outfits around it.</p>
      ) : (
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 border-t border-ink/15 pt-8 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((g: Garment) => (
            <li key={g.id}>
              <div className={clsx('aspect-square overflow-hidden rounded-xl bg-surface', g.availability && g.availability !== 'available' && 'opacity-50')}>
                {g.imageUrl
                  ? <img src={g.imageUrl} alt={g.name} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
                  : <div className="p-4"><FlatLay garment={g} className="aspect-square w-full" /></div>}
              </div>
              <p className="mt-2 text-sm">{g.name}</p>
              <p className="text-xs text-ink-soft">
                {SUBTYPES[g.subtype].category}
                {g.sourceUrl && <>{', '}<a href={g.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4 hover:text-ink">product page</a></>}
              </p>
              <label className="sr-only" htmlFor={`a-${g.id}`}>Status of {g.name}</label>
              <select id={`a-${g.id}`} value={g.availability ?? 'available'} onChange={(e) => void setAvailability(g.id, e.target.value as Availability)} className="mt-2 h-8 w-full rounded-lg border border-line bg-white/60 px-2 text-xs">
                {STATES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <button type="button" onClick={() => void remove(g.id)} className="mt-2 text-xs text-ink-soft underline underline-offset-4 hover:text-ink">Remove</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
