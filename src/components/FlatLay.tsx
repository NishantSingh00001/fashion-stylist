import { useId } from 'react'
import type { Garment, Subtype } from '@/engine'

/* ---------- color helpers ---------- */
type RGB = [number, number, number]
const toRgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = ([r, g, b]: RGB) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (hex: string, to: RGB, t: number) => {
  const c = toRgb(hex)
  return toHex([c[0] + (to[0] - c[0]) * t, c[1] + (to[1] - c[1]) * t, c[2] + (to[2] - c[2]) * t])
}
const darken = (hex: string, t: number) => mix(hex, [10, 12, 16], t)
const lighten = (hex: string, t: number) => mix(hex, [255, 255, 255], t)

/* ---------- drawing model ---------- */
type Kind = 'line' | 'soft' | 'dark' | 'light' | 'rib' | 'knit' | 'stitch' | 'dot' | 'fade' | 'strap'
interface Detail { k: Kind; d: string }
type Pt = [number, number]

interface Shape {
  /** Closed outline path. */
  outline: string
  /** Drawn behind the outline, for example a hood. */
  under?: Detail[]
  /** Drawn once as written. */
  center?: Detail[]
  /** Drawn as written and again mirrored across the middle. */
  side?: Detail[]
  /** Fixed sole color for shoes. */
  sole?: string
}

const f = (n: number) => String(Math.round(n * 10) / 10)

/** Build a left-right symmetric outline from its left half. `neck` closes the top. */
function sym(left: Pt[], neck?: { dip: number; v?: boolean }): string {
  const mirror = left
    .slice()
    .reverse()
    .filter((p) => p[0] !== 50)
    .map(([x, y]) => [100 - x, y] as Pt)
  const pts = [...left, ...mirror]
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (const [x, y] of pts.slice(1)) d += `L${f(x)} ${f(y)}`
  if (neck) d += neck.v ? `L50 ${neck.dip}Z` : `Q50 ${neck.dip} ${f(left[0][0])} ${f(left[0][1])}Z`
  else d += 'Z'
  return d
}

const D = (k: Kind, d: string): Detail => ({ k, d })
const dots = (xs: number[][]): Detail[] => xs.map(([x, y]) => D('dot', `${x},${y}`))
const col = (x: number, ys: number[]) => dots(ys.map((y) => [x, y]))

/* ---------- garment geometry ---------- */
const TEE: Pt[] = [[39, 9], [20, 17], [8, 37], [22, 43], [27, 36], [27, 90]]
const LONG: Pt[] = [[39, 9], [20, 16], [9, 70], [21, 73], [27, 42], [27, 90]]
const JACKET: Pt[] = [[39, 9], [19, 17], [8, 72], [20, 75], [27, 42], [27, 92]]

const crewRib = D('rib', 'M39.5 9.5 Q50 21 60.5 9.5')
const armhole = D('soft', 'M27 42 Q25 28 20 16.5')
const teeArmhole = D('soft', 'M27 36 Q25 26 20 17')
const longCuff = D('rib', 'M9.6 66.6 L21.5 69.7')
const shirtCollar = (): Detail[] => [D('light', 'M39 8.5 L50 26 L42 29.5 L33 14Z')]
const shirtCenter = (n: number): Detail[] => [
  D('soft', 'M50 26 V90'),
  ...col(50, Array.from({ length: n }, (_, i) => 36 + i * (50 / n))),
]

const TROUSER_LEFT: Pt[] = [[31, 8], [27, 94], [47, 94], [50, 38]]
const loops = (xs: number[]): Detail[] => xs.map((x) => D('line', `M${x} 7 V15`))

const SHAPES: Record<Subtype, Shape> = {
  tshirt: {
    outline: sym(TEE, { dip: 20 }),
    center: [crewRib, D('soft', 'M27 86 H73')],
    side: [teeArmhole, D('soft', 'M9.6 33.5 L23 39.2')],
  },
  tank: {
    outline: sym([[36, 8], [30, 8], [28, 28], [33, 38], [27, 44], [27, 90]], { dip: 34 }),
    center: [D('soft', 'M27 86 H73')],
    side: [D('soft', 'M28 28 Q33 34 27 44')],
  },
  henley: {
    outline: sym(LONG, { dip: 20 }),
    center: [crewRib, D('soft', 'M47 19 H53 V44 H47Z'), ...col(50, [24, 32, 40]), D('rib', 'M27 86 H73')],
    side: [armhole, longCuff],
  },
  polo: {
    outline: sym(TEE, { dip: 20 }),
    center: [D('soft', 'M47 22 H53 V42 H47Z'), ...col(50, [28, 36]), D('soft', 'M27 86 H73')],
    side: [teeArmhole, D('light', 'M39 8.5 L48 22 L43 25.5 L34 13Z'), D('rib', 'M9.6 33.2 L22.8 39')],
  },
  shirt: {
    outline: sym(LONG, { dip: 22 }),
    center: [...shirtCenter(5), D('soft', 'M27 86 Q50 90 73 86')],
    side: [armhole, longCuff, ...shirtCollar(), D('soft', 'M30 24 Q40 29 50 26')],
  },
  oxford_shirt: {
    outline: sym(LONG, { dip: 22 }),
    center: [...shirtCenter(5), D('soft', 'M27 86 Q50 90 73 86')],
    side: [armhole, longCuff, ...shirtCollar(), D('soft', 'M30 24 Q40 29 50 26'), D('line', 'M32 44 H42 V54 L37 57 L32 54Z')],
  },
  dress_shirt: {
    outline: sym(LONG, { dip: 22 }),
    center: [...shirtCenter(6), D('soft', 'M48.4 26 V90 M51.6 26 V90')],
    side: [armhole, D('rib', 'M9.6 65.4 L21.4 68.4'), ...shirtCollar(), D('soft', 'M30 24 Q40 29 50 26')],
  },
  sweater: {
    outline: sym(LONG, { dip: 21 }),
    center: [crewRib, D('rib', 'M27 85 H73'), D('knit', 'M38 32 V80 M44 32 V80 M56 32 V80 M62 32 V80')],
    side: [armhole, longCuff, D('knit', 'M18 30 L12 64')],
  },
  hoodie: {
    outline: sym(LONG, { dip: 20 }),
    under: [D('dark', 'M34 14 Q50 -8 66 14 Q50 30 34 14Z')],
    center: [D('dark', 'M40 12 Q50 30 60 12 Q50 22 40 12Z'), D('line', 'M32 66 H68 L72 84 H28Z'), D('rib', 'M27 86 H73')],
    side: [armhole, longCuff, D('line', 'M45 22 V37'), D('soft', 'M32 66 L36 84')],
  },

  jeans: {
    outline: sym([[31, 8], [28, 94], [47, 94], [50, 38]]),
    center: [D('line', 'M31 8 H69 V14 H31Z'), D('stitch', 'M50 14 V32 Q50 37 55 36')],
    side: [...loops([36.5]), D('stitch', 'M31 15 Q39 17 41 30'), D('stitch', 'M28.4 90 H47'), D('dot', '41,30')],
  },
  chinos: {
    outline: sym([[32, 8], [29, 94], [47, 94], [50, 38]]),
    center: [D('line', 'M32 8 H68 V14 H32Z'), D('soft', 'M50 14 V34')],
    side: [...loops([37]), D('line', 'M32 15 Q39 18 40 29'), D('soft', 'M29.4 89 H47')],
  },
  trousers: {
    outline: sym(TROUSER_LEFT),
    center: [D('line', 'M31 8 H69 V14 H31Z'), D('soft', 'M50 14 V34'), D('dot', '46,11')],
    side: [...loops([37]), D('line', 'M31 15 Q38 18 40 28'), D('soft', 'M38.5 32 L36.5 92'), D('soft', 'M27.4 90 H47')],
  },
  cargo: {
    outline: sym([[30, 8], [24, 94], [48, 94], [50, 40]]),
    center: [D('line', 'M30 8 H70 V14 H30Z')],
    side: [...loops([36]), D('line', 'M26.5 52 H39 V68 H26.5Z'), D('soft', 'M26.5 57 H39'), D('dot', '32.7,60'),
      D('rib', 'M24.4 89 H48')],
  },
  joggers: {
    outline: sym([[30, 8], [27, 60], [33, 92], [46, 92], [48, 58], [50, 40]]),
    center: [D('rib', 'M30 11 H70'), D('line', 'M46 15 Q44 24 46 29 M54 15 Q56 24 54 29')],
    side: [D('soft', 'M30 17 Q36 25 35 40'), D('rib', 'M33.4 88.5 H46.6')],
  },
  shorts: {
    outline: sym([[29, 12], [23, 60], [47, 60], [50, 34]]),
    center: [D('line', 'M29 12 H71 V18 H29Z'), D('soft', 'M50 18 V34')],
    side: [D('line', 'M29 20 Q36 24 37 34'), D('soft', 'M23.4 56 H47')],
  },
  training_shorts: {
    outline: sym([[29, 12], [23, 58], [47, 58], [50, 34]]),
    center: [D('rib', 'M29 15 H71'), D('line', 'M46 19 Q44 26 46 30 M54 19 Q56 26 54 30')],
    side: [D('light', 'M27.5 22 L24.6 56 L27 56 L30 22Z'), D('soft', 'M23.4 55 H47')],
  },

  overshirt: {
    outline: sym(LONG, { dip: 22 }),
    center: [...shirtCenter(5), D('soft', 'M27 86 H73')],
    side: [armhole, longCuff, ...shirtCollar(), D('line', 'M31 40 H42 V52 H31Z'), D('soft', 'M31 45 H42'), D('dot', '36.5,48.5')],
  },
  denim_jacket: {
    outline: sym([[39, 9], [20, 16], [9, 68], [21, 71], [27, 40], [27, 84]], { dip: 22 }),
    center: [D('stitch', 'M48 26 V84 M52 26 V84'), ...col(50, [32, 44, 56, 68]), D('line', 'M27 78 H73'), D('stitch', 'M27.6 81 H72.4')],
    side: [armhole, D('rib', 'M9.6 64.6 L21.5 67.6'), ...shirtCollar(), D('stitch', 'M28 24 Q40 29 50 27'),
      D('line', 'M31 36 H42 V46 L36.5 49.5 L31 46Z'), D('dot', '36.5,41')],
  },
  bomber: {
    outline: sym([[39, 9], [20, 16], [9, 70], [21, 73], [27, 42], [27, 82]], { dip: 22 }),
    center: [D('rib', 'M36 11 Q50 25 64 11'), D('line', 'M50 24 V82'), D('dot', '50,28'), D('rib', 'M27 80 H73')],
    side: [armhole, longCuff, D('soft', 'M31 52 L40 62')],
  },
  leather_jacket: {
    outline: sym([[39, 9], [20, 16], [9, 66], [21, 69], [27, 40], [27, 80]], { dip: 34, v: true }),
    center: [D('dark', 'M39 9 L50 34 L61 9Z'), D('line', 'M50 34 L45 80'), D('soft', 'M52 34 L48 80')],
    side: [armhole, D('soft', 'M9.6 62.5 L21.5 65.5'), D('light', 'M39 9 L50 34 L41 40 L31 21Z'),
      D('line', 'M31 54 L40 60'), D('dot', '35.5,57')],
  },
  cardigan: {
    outline: sym(LONG, { dip: 40, v: true }),
    center: [D('dark', 'M39 9 L50 40 L61 9Z'), D('line', 'M47.5 40 H52.5 V90 H47.5Z'), ...col(50, [48, 58, 68, 78]),
      D('rib', 'M27 85 H73'), D('knit', 'M38 40 V80 M62 40 V80')],
    side: [armhole, longCuff, D('line', 'M31 64 H41 V76 H31Z')],
  },
  blazer: {
    outline: sym(JACKET, { dip: 36, v: true }),
    center: [D('dark', 'M39 9 L50 36 L61 9Z'), D('soft', 'M50 52 V92'), ...col(50, [62, 76])],
    side: [armhole, D('soft', 'M8.6 68.4 L19.6 71.4'), D('light', 'M39 9 L50 36 L45 52 L32 26Z'), D('line', 'M35.5 16 L40.5 20'),
      D('line', 'M31 73 H43 V77 H31Z'), D('line', 'M31 47 H38')],
  },
  suit_jacket: {
    outline: sym(JACKET, { dip: 36, v: true }),
    center: [D('dark', 'M39 9 L50 36 L61 9Z'), D('soft', 'M50 52 V92'), ...col(50, [62, 76])],
    side: [armhole, D('soft', 'M8.6 68.4 L19.6 71.4'), D('light', 'M39 9 L50 36 L45 52 L32 26Z'), D('line', 'M35.5 16 L40.5 20'),
      D('line', 'M31 73 H43 V77 H31Z'), D('line', 'M31 47 H38')],
  },
  coat: {
    outline: sym([[39, 9], [19, 17], [8, 80], [20, 83], [27, 42], [27, 98]], { dip: 36, v: true }),
    center: [D('dark', 'M39 9 L50 36 L61 9Z'), D('soft', 'M50 44 V98')],
    side: [armhole, D('soft', 'M8.8 76.4 L19.8 79.4'), D('light', 'M39 9 L50 36 L46 50 L31 26Z'),
      ...col(44, [58, 72, 86]), D('line', 'M30 78 H41'), D('soft', 'M27 92 H50')],
  },

  sneakers: {
    outline: 'M7 62 Q7 46 14 42 L28 40 Q35 38 39 31 L49 35 Q58 50 79 52 Q95 54 95 64 L95 70 L7 70Z',
    center: [D('dark', 'M14 42 L28 40 Q34 39 39 31 L35 44 Q24 46 14 49Z'), D('light', 'M39 31 L49 35 L52 43 L42 38Z'),
      D('line', 'M41 34 L45 41 M45 36 L49 43 M49 38 L53 45'), D('soft', 'M72 52 Q88 54 90 66'), D('soft', 'M7 58 Q18 58 22 68')],
    sole: '#f1f1ee',
  },
  running_shoes: {
    outline: 'M7 58 Q7 44 14 40 L28 38 Q35 36 39 29 L49 33 Q58 46 79 49 Q95 51 95 60 L95 66 L7 66Z',
    center: [D('dark', 'M14 40 L28 38 Q34 37 39 29 L35 42 Q24 44 14 47Z'), D('light', 'M39 29 L49 33 L52 41 L42 36Z'),
      D('line', 'M41 32 L45 39 M45 34 L49 41'), D('light', 'M26 62 Q50 52 78 60 L78 63 Q50 56 26 65Z'), D('soft', 'M60 46 L72 50 M56 50 L70 54')],
    sole: '#e9ebee',
  },
  boots: {
    outline: 'M12 14 H44 L46 44 Q64 50 84 54 Q96 56 96 66 L96 70 H12Z',
    center: [D('dark', 'M16 40 H42 V57 H16Z'), D('knit', 'M20 40 V57 M24 40 V57 M28 40 V57 M32 40 V57 M36 40 V57'),
      D('line', 'M16 14 V8 H22 V14'), D('soft', 'M12 38 H44'), D('soft', 'M72 54 Q88 56 90 68')],
    sole: '#262626',
  },
  loafers: {
    outline: 'M6 62 Q6 52 14 50 L34 48 Q48 44 60 50 Q92 54 96 66 L96 70 H6Z',
    center: [D('dark', 'M14 50 L34 48 Q26 54 14 59Z'), D('light', 'M36 47 Q48 44 60 50 L58 58 Q46 52 34 55Z'),
      D('line', 'M42 52 H52'), D('soft', 'M72 53 Q88 56 92 66')],
    sole: '#262626',
  },
  derbies: {
    outline: 'M6 62 Q6 46 14 42 L32 40 Q40 36 44 33 L54 38 Q64 50 82 53 Q96 56 96 66 L96 70 H6Z',
    center: [D('dark', 'M14 42 L32 40 Q27 48 14 52Z'), D('light', 'M42 33 L54 38 L60 47 L48 42Z'),
      D('line', 'M40 38 L47 44 M45 36 L52 42 M50 38 L56 45'), D('soft', 'M70 52 Q86 56 90 67')],
    sole: '#262626',
  },
  oxfords: {
    outline: 'M6 62 Q6 46 14 42 L32 40 Q40 36 44 33 L54 38 Q64 50 82 53 Q96 56 96 66 L96 70 H6Z',
    center: [D('dark', 'M14 42 L32 40 Q27 48 14 52Z'), D('line', 'M40 36 L46 41 M44 34 L50 39 M48 36 L54 42'),
      D('soft', 'M68 52 Q82 54 84 66'), D('soft', 'M70 58 H72 M76 58 H78')],
    sole: '#262626',
  },
  sandals: {
    outline: 'M6 70 Q6 62 16 62 L84 62 Q96 62 96 70 Q96 78 84 78 L16 78 Q6 78 6 70Z',
    center: [D('strap', 'M28 62 Q46 32 68 62 L59 62 Q47 44 37 62Z'), D('strap', 'M9 62 Q7 46 21 49 L23 56 Q15 56 15 62Z'),
      D('dot', '47,45')],
    sole: '#b99a73',
  },
}

/* ---------- renderer ---------- */
function paint(d: Detail, base: string, edge: string, i: number) {
  switch (d.k) {
    case 'line': return <path key={i} d={d.d} fill="none" stroke={edge} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    case 'soft': return <path key={i} d={d.d} fill="none" stroke={darken(base, 0.28)} strokeOpacity="0.7" strokeWidth="0.9" strokeLinecap="round" />
    case 'dark': return <path key={i} d={d.d} fill={darken(base, 0.5)} stroke={edge} strokeWidth="0.8" strokeLinejoin="round" />
    case 'light': return <path key={i} d={d.d} fill={lighten(base, 0.16)} stroke={edge} strokeWidth="0.9" strokeLinejoin="round" />
    case 'strap': return <path key={i} d={d.d} fill={lighten(base, 0.12)} stroke={edge} strokeWidth="0.9" strokeLinejoin="round" />
    case 'rib': return <path key={i} d={d.d} fill="none" stroke={darken(base, 0.3)} strokeOpacity="0.55" strokeWidth="4.4" strokeDasharray="0.8 1.5" />
    case 'knit': return <path key={i} d={d.d} fill="none" stroke={darken(base, 0.35)} strokeOpacity="0.35" strokeWidth="0.9" strokeDasharray="1 2.2" strokeLinecap="round" />
    case 'stitch': return <path key={i} d={d.d} fill="none" stroke="#d6a45c" strokeWidth="0.8" strokeDasharray="2 1.6" strokeLinecap="round" />
    case 'dot': {
      const [x, y] = d.d.split(',').map(Number)
      return <circle key={i} cx={x} cy={y} r="1.3" fill={darken(base, 0.5)} stroke={lighten(base, 0.3)} strokeWidth="0.3" />
    }
    case 'fade': {
      const [x, y, rx, ry] = d.d.split(',').map(Number)
      return <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#fff" opacity="0.16" />
    }
  }
}

/** Flat-lay drawing of a garment in its own color, with seams, trims and soft shading. */
export function FlatLay({ garment, className }: { garment: Garment; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const s = SHAPES[garment.subtype]
  const base = garment.color
  const edge = darken(base, 0.42)
  const isShoe = garment.category === 'shoes'

  const render = (list: Detail[] | undefined, key: string) => list?.map((d, i) => paint(d, base, edge, i + key.length * 100))
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={garment.name} className={className}>
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={lighten(base, 0.14)} />
          <stop offset="0.55" stopColor={base} />
          <stop offset="1" stopColor={darken(base, 0.16)} />
        </linearGradient>
        <clipPath id={`c${uid}`}><path d={s.outline} /></clipPath>
      </defs>
      {s.under && s.under.map((d, i) => paint(d, base, edge, i + 900))}
      {isShoe && s.sole && (
        <path d={garment.subtype === 'sneakers' || garment.subtype === 'running_shoes' ? 'M5 69 H97 V75 Q97 80 91 80 H11 Q5 80 5 75Z' : garment.subtype === 'sandals' ? '' : 'M6 70 H97 V76 H8Z'}
          fill={s.sole} stroke={darken(s.sole, 0.4)} strokeWidth="0.9" strokeLinejoin="round" />
      )}
      <path d={s.outline} fill={`url(#g${uid})`} stroke={edge} strokeWidth="1.3" strokeLinejoin="round" />
      <g clipPath={`url(#c${uid})`}>
        <rect x="50" y="0" width="50" height="100" fill="#000" opacity="0.05" />
        <g>{render(s.side, 's')?.filter((_, i) => s.side![i].k === 'fade')}</g>
        <g transform="matrix(-1 0 0 1 100 0)">{render(s.side, 's')?.filter((_, i) => s.side![i].k === 'fade')}</g>
      </g>
      {render(s.center, 'c')}
      <g>{render(s.side, 'a')?.filter((_, i) => s.side![i].k !== 'fade')}</g>
      <g transform="matrix(-1 0 0 1 100 0)">{render(s.side, 'b')?.filter((_, i) => s.side![i].k !== 'fade')}</g>
    </svg>
  )
}
