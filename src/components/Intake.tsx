import { clsx } from 'clsx'
import type { Archetype, Build, OccasionId, Subtype } from '@/engine'
import { OCCASIONS } from '@/engine'
import { ARCHETYPES, BUILDS, COLORS, PIECE_GROUPS, subtypeLabel } from '@/lib/options'
import { BodyFigure } from './BodyFigure'
import { RollText } from '@/lib/motion'

export interface IntakeState {
  heightCm: number
  build: Build
  occasion: OccasionId
  temperatureC: string
  archetype: Archetype | null
  pieceSubtype: Subtype | null
  pieceColor: string
}

interface Props {
  value: IntakeState
  onChange: (patch: Partial<IntakeState>) => void
  onSurprise: () => void
}

const legend = 'mb-3 block text-lg font-medium tracking-tight text-ink'
const chip =
  'min-h-10 rounded-lg border px-4 text-sm transition-colors duration-200 hover:border-ink focus-visible:z-10'

export function Intake({ value, onChange, onSurprise }: Props) {
  return (
    <form className="space-y-10" onSubmit={(e) => e.preventDefault()}>
      <fieldset>
        <legend className={legend}>Where are you going?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Occasion">
          {(Object.keys(OCCASIONS) as OccasionId[]).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={value.occasion === id}
              onClick={() => onChange({ occasion: id })}
              className={clsx(
                chip,
                value.occasion === id ? 'border-ink bg-ink text-mist' : 'border-line bg-white/50 text-ink',
              )}
            >
              {OCCASIONS[id].label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={legend}>Your build</legend>
        <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label="Build">
          {BUILDS.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={value.build === b.id}
              onClick={() => onChange({ build: b.id })}
              className={clsx(
                'flex flex-col items-center gap-2 border-b-2 px-1 pb-2 pt-1 text-xs transition-colors duration-150',
                value.build === b.id ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink',
              )}
            >
              <BodyFigure build={b.id} className="h-20 w-auto" />
              {b.label}
            </button>
          ))}
        </div>
        <div className="mt-6 flex items-center gap-4">
          <label htmlFor="height" className="text-sm text-ink-soft">Height</label>
          <input
            id="height"
            type="range"
            min={140}
            max={205}
            value={value.heightCm}
            onChange={(e) => onChange({ heightCm: Number(e.target.value) })}
            className="h-1 flex-1 cursor-pointer accent-ink"
          />
          <output htmlFor="height" className="w-16 text-right text-sm tabular-nums text-ink">{value.heightCm} cm</output>
        </div>
      </fieldset>

      <fieldset>
        <legend className={legend}>Already own something to wear?</legend>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="piece" className="sr-only">Piece</label>
          <select
            id="piece"
            value={value.pieceSubtype ?? ''}
            onChange={(e) => onChange({ pieceSubtype: (e.target.value || null) as Subtype | null })}
            className="h-10 min-w-48 rounded-lg border border-line bg-white/60 px-3 text-sm text-ink"
          >
            <option value="">Start from scratch</option>
            {PIECE_GROUPS.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.items.map((s) => (
                  <option key={s} value={s}>{subtypeLabel(s)}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        {value.pieceSubtype && (
          <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Piece color">
            {COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                role="radio"
                aria-checked={value.pieceColor === c.hex}
                aria-label={c.name}
                title={c.name}
                onClick={() => onChange({ pieceColor: c.hex })}
                style={{ backgroundColor: c.hex }}
                className={clsx(
                  'size-8 rounded-full border border-ink/20 outline-offset-2',
                  value.pieceColor === c.hex && 'outline outline-2 outline-ink',
                )}
              />
            ))}
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className={legend}>Optional details</legend>
        <div className="flex flex-wrap items-end gap-6">
          <div>
            <label htmlFor="temp" className="mb-1 block text-sm text-ink-soft">Temperature, in C</label>
            <input
              id="temp"
              inputMode="numeric"
              placeholder="Any"
              value={value.temperatureC}
              onChange={(e) => onChange({ temperatureC: e.target.value.replace(/[^\d-]/g, '').slice(0, 3) })}
              className="h-10 w-24 rounded-lg border border-line bg-white/60 px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="style" className="mb-1 block text-sm text-ink-soft">Your style</label>
            <select
              id="style"
              value={value.archetype ?? ''}
              onChange={(e) => onChange({ archetype: (e.target.value || null) as Archetype | null })}
              className="h-10 w-40 rounded-lg border border-line bg-white/60 px-3 text-sm"
            >
              <option value="">No preference</option>
              {ARCHETYPES.map((a) => (
                <option key={a.id} value={a.id}>{a.label}</option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <button
        type="button"
        onClick={onSurprise}
        className="group inline-flex h-12 items-center rounded-lg bg-ink px-8 text-base text-mist"
      >
        <RollText text="Surprise me" />
      </button>
    </form>
  )
}
