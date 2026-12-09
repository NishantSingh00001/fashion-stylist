import type { Context, ScoredOutfit } from '@/engine'
import { explain, matchOutfitToCloset } from '@/engine'
import type { Garment } from '@/engine'
import { FORMALITY_WORDS } from '@/lib/options'
import { FlatLay } from './FlatLay'
import { Figure } from './Figure'
import type { Build } from '@/engine'

function Meter({ label, left, right, pos }: { label: string; left: string; right: string; pos: number }) {
  return (
    <div className="text-xs text-ink-soft">
      <div className="mb-1 flex justify-between"><span>{left}</span><span>{right}</span></div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={1} aria-valuenow={pos} className="relative h-px bg-ink/30">
        <span className="absolute top-1/2 block size-2.5 -translate-x-1/2 -translate-y-1/2 bg-amber" style={{ left: `${pos * 100}%` }} />
      </div>
    </div>
  )
}

export function OutfitView({ s, ctx, lead, closet = [], build, heightCm }: {
  s: ScoredOutfit; ctx: Context; lead?: boolean; closet?: Garment[]; build: Build; heightCm: number
}) {
  const { top, bottom, shoes, outerwear } = s.outfit
  const pieces = [outerwear, top, bottom, shoes].filter((g) => g !== undefined)
  const fIdx = Math.min(4, Math.max(0, Math.round(s.formality) - 1))
  const lines = explain(s, 3)
  const owned = pieces.filter((g) => g.owned)
  const suggested = pieces.filter((g) => !g.owned)
  const swaps = closet.length
    ? matchOutfitToCloset(suggested.map((g) => ({ category: g.category, subtype: g.subtype, color: g.color })), closet.filter((c) => !owned.some((o) => o.id === c.id)), { minSimilarity: 0.7 })
        .matches.map((m, i) => (m ? { from: suggested[i], to: m.garment } : null)).filter((x) => x !== null)
    : []
  return (
    <article className="grid gap-x-10 gap-y-6 border-t border-ink/15 py-10 sm:grid-cols-[13rem_minmax(0,1fr)]" data-occasion={ctx.occasion}>
      <div className="mx-auto w-40 sm:mx-0 sm:w-full">
        <Figure outfit={s.outfit} build={build} heightCm={heightCm} className="w-full" />
        <p className="mt-1 text-center font-mono text-[11px] uppercase tracking-wide text-ink-soft">On your build</p>
      </div>
      <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 className={lead ? 'text-3xl tracking-tight' : 'text-2xl tracking-tight'}>
          {top.name} with {bottom.name.toLowerCase()}
        </h3>
        <p className="font-mono text-3xl tabular-nums">{Math.round(s.score)}<span className="ml-1 text-sm text-ink-soft">out of 100</span></p>
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
        {pieces.map((g) => (
          <li key={g.id}>
            <div className="rounded-xl bg-white/60 p-4"><FlatLay garment={g} className="aspect-square w-full" /></div>
            <p className="mt-2 text-sm text-ink-soft">{g.name}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 grid gap-8 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Meter label="Formality" left="Casual" right="Formal" pos={(s.formality - 1) / 4} />
          <Meter label="Boldness" left="Safe" right="Bold" pos={s.boldness} />
          <p className="text-sm text-ink-soft">Reads as {FORMALITY_WORDS[fIdx].toLowerCase()}</p>
        </div>
        <div className="space-y-2 text-sm leading-6">
          {lines.map((l) => (<p key={l}>{l}</p>))}
          {owned.length > 0 && <p className="text-ink-soft">From your closet: {owned.map((g) => g.name).join(', ')}.</p>}
          {swaps.map((w) => (<p key={w.from.id} className="text-ink-soft">You own a close match for the {w.from.name.toLowerCase()}: your {w.to.name.toLowerCase()}.</p>))}
        </div>
      </div>
      </div>
    </article>
  )
}
