import { useState } from 'react'
import { clsx } from 'clsx'
import { SUBTYPES } from '@/engine'
import type { Garment, Subtype } from '@/engine'
import { COLORS, PIECE_GROUPS, subtypeLabel } from '@/lib/options'
import { Reveal, RollText } from '@/lib/motion'
import { authConfigured } from '@/lib/firebase'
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

export function Closet({ closet }: { closet: ClosetApi }) {
  const { items, user, error, add, remove, setAvailability, signIn, signOut } = closet
  const [subtype, setSubtype] = useState<Subtype>('tshirt')
  const [color, setColor] = useState(COLORS[1].hex)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const colorName = COLORS.find((c) => c.hex === color)?.name ?? 'Custom'
  const submit = async () => {
    setBusy(true)
    await add({ subtype, color, name: name.trim() || `${colorName} ${subtypeLabel(subtype)}` })
    setName('')
    setBusy(false)
  }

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

      <form className="mt-10 flex flex-wrap items-end gap-x-6 gap-y-5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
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
            {COLORS.map((c) => (
              <button key={c.hex} type="button" role="radio" aria-checked={color === c.hex} aria-label={c.name} title={c.name}
                onClick={() => setColor(c.hex)} style={{ backgroundColor: c.hex }}
                className={clsx('size-8 rounded-full border border-ink/20 outline-offset-2', color === c.hex && 'outline outline-2 outline-ink')} />
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="c-name" className="mb-1 block text-sm text-ink-soft">Name, optional</label>
          <input id="c-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={`${colorName} ${subtypeLabel(subtype)}`} className={clsx(field, 'w-56')} />
        </div>
        <button type="submit" disabled={busy} className="group inline-flex h-10 items-center rounded-lg bg-ink px-5 text-sm text-mist disabled:opacity-60">
          <RollText text="Add to closet" />
        </button>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-oxblood">{error}</p>}

      {items.length === 0 ? (
        <p className="mt-12 border-t border-ink/15 pt-8 text-ink-soft">Your closet is empty. Add a piece above and the stylist will build outfits around it.</p>
      ) : (
        <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 border-t border-ink/15 pt-8 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((g: Garment) => (
            <li key={g.id}>
              <div className={clsx('rounded-xl bg-surface p-4', g.availability && g.availability !== 'available' && 'opacity-50')}>
                <FlatLay garment={g} className="aspect-square w-full" />
              </div>
              <p className="mt-2 text-sm">{g.name}</p>
              <p className="text-xs text-ink-soft">{SUBTYPES[g.subtype].category}</p>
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
