import { useMemo, useRef, useState } from 'react'
import type { Context, Garment, Profile, ScoredOutfit } from '@/engine'
import { recommendOutfits, surpriseMe } from '@/engine'
import { Intake } from '@/components/Intake'
import type { IntakeState } from '@/components/Intake'
import { OutfitView } from '@/components/OutfitView'
import { AnimatedGroup } from '@/components/motion-primitives/animated-group'
import { COLORS, PIECE_GROUPS, subtypeLabel } from '@/lib/options'
import { Reveal } from '@/lib/motion'

const INITIAL: IntakeState = {
  heightCm: 175, build: 'average', occasion: 'casual', temperatureC: '', archetype: null,
  pieceSubtype: null, pieceColor: COLORS[3].hex,
}

export function Stylist({ closet }: { closet: Garment[] }) {
  const [useMine, setUseMine] = useState(true)
  const activeCloset = useMine ? closet : []
  const [state, setState] = useState<IntakeState>(INITIAL)
  const [surprise, setSurprise] = useState<{ seed: string; key: string } | null>(null)
  const top = useRef<HTMLDivElement>(null)

  const profile: Profile = useMemo(
    () => ({ heightCm: state.heightCm, build: state.build, ...(state.archetype ? { archetype: state.archetype } : {}) }),
    [state.heightCm, state.build, state.archetype],
  )
  const context: Context = useMemo(() => {
    const t = Number.parseInt(state.temperatureC, 10)
    return { occasion: state.occasion, ...(Number.isFinite(t) ? { temperatureC: t } : {}) }
  }, [state.occasion, state.temperatureC])
  const anchor: Garment | undefined = useMemo(() => {
    if (!state.pieceSubtype) return undefined
    const group = PIECE_GROUPS.find((gr) => gr.items.includes(state.pieceSubtype!))!
    const colorName = COLORS.find((c) => c.hex === state.pieceColor)?.name ?? ''
    return {
      id: 'anchor', name: `${colorName} ${subtypeLabel(state.pieceSubtype)}`.trim(), category: group.category,
      subtype: state.pieceSubtype, color: state.pieceColor, pattern: 'solid', fit: 'regular', owned: true,
    }
  }, [state.pieceSubtype, state.pieceColor])

  const key = JSON.stringify([profile, context, anchor?.subtype, anchor?.color, activeCloset.map((g) => `${g.id}${g.availability ?? ''}`)])
  const results: ScoredOutfit[] = useMemo(() => {
    const input = { profile, context, closet: activeCloset, ...(anchor ? { anchor } : {}) }
    if (surprise && surprise.key === key) {
      const one = surpriseMe(input, surprise.seed)
      return one ? [one] : []
    }
    return recommendOutfits({ ...input, count: 4 })
  }, [profile, context, anchor, surprise, key, activeCloset])
  const showingSurprise = surprise?.key === key

  return (
    <section id="stylist" ref={top} className="mx-4 mt-4 rounded-2xl bg-surface px-6 py-24 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-2xl text-4xl leading-tight sm:text-5xl">Tell it where you are going. It shows what to wear.</Reveal>
        <div className="mt-16 grid gap-16 lg:grid-cols-[26rem_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <Intake value={state} onChange={(patch) => setState((s) => ({ ...s, ...patch }))} onSurprise={() => setSurprise({ seed: crypto.randomUUID(), key })} />
          </div>
          <div aria-live="polite">
            {closet.length > 0 && (
              <label className="mb-4 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={useMine} onChange={(e) => setUseMine(e.target.checked)} className="size-4 accent-ink" />
                Build outfits from my closet ({closet.length} {closet.length === 1 ? 'piece' : 'pieces'})
              </label>
            )}
            <h3 className="mb-2 font-mono text-xs uppercase tracking-wide text-ink-soft">
              {showingSurprise ? 'Your surprise outfit' : anchor ? `Built around your ${anchor.name.toLowerCase()}` : 'Outfits for you'}
            </h3>
            {results.length === 0 ? (
              <p className="border-t border-ink/15 py-8 text-ink-soft">Nothing in the rules fits that piece for this occasion. Try another piece or occasion.</p>
            ) : (
              <AnimatedGroup key={key + (showingSurprise ? surprise!.seed : '')} preset="fade">
                {results.map((r, i) => (
                  <OutfitView closet={activeCloset} build={state.build} heightCm={state.heightCm} key={`${r.outfit.top.id}${r.outfit.bottom.id}${r.outfit.shoes.id}${r.outfit.outerwear?.id ?? ''}`} s={r} ctx={context} lead={i === 0} />
                ))}
              </AnimatedGroup>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
