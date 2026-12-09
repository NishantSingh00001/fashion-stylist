import type { Build } from '@/engine'

/** Shoulder, waist and hip half-widths in a 100 wide box. */
const DIMS: Record<Build, [number, number, number]> = {
  slim: [15, 11, 13],
  athletic: [22, 13, 15],
  average: [18, 15, 17],
  broad: [24, 20, 20],
  curvy: [18, 12, 23],
  plus: [24, 24, 26],
}

export function BodyFigure({ build, className }: { build: Build; className?: string }) {
  const [s, w, h] = DIMS[build]
  const c = 50
  const d = [
    `M${c - 5} 30`,
    `Q${c - s} 32 ${c - s} 44`,
    `L${c - s + 2} 70`,
    `Q${c - w} 74 ${c - w} 84`,
    `Q${c - h} 100 ${c - h + 1} 112`,
    `L${c - 7} 168`,
    `L${c - 2} 168`,
    `L${c} 124`,
    `L${c + 2} 168`,
    `L${c + 7} 168`,
    `L${c + h - 1} 112`,
    `Q${c + h} 100 ${c + w} 84`,
    `Q${c + w} 74 ${c + s - 2} 70`,
    `L${c + s} 44`,
    `Q${c + s} 32 ${c + 5} 30`,
    'Z',
  ].join('')
  return (
    <svg viewBox="0 0 100 172" aria-hidden className={className}>
      <circle cx={c} cy="16" r="10" fill="currentColor" />
      <path d={d} fill="currentColor" />
    </svg>
  )
}
