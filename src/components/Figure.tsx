import { useId } from 'react'
import type { ReactNode } from 'react'
import type { Build, Fit, Garment, Outfit, Subtype } from '@/engine'

/* Fashion-sketch figure drawn to the user's build and height, wearing the outfit.
   Everything is computed from rules, so the same outfit always draws the same way. */

const INK = '#14161a'
const MANNEQUIN = '#d3d6db'

/** Half-widths in head units: shoulder, chest, waist, hip, and limb thickness. */
const BODY: Record<Build, { S: number; C: number; W: number; H: number; L: number }> = {
  slim: { S: 0.88, C: 0.72, W: 0.58, H: 0.7, L: 0.88 },
  athletic: { S: 1.15, C: 0.98, W: 0.68, H: 0.78, L: 1.08 },
  average: { S: 1.0, C: 0.84, W: 0.72, H: 0.84, L: 1 },
  broad: { S: 1.22, C: 1.08, W: 0.95, H: 0.95, L: 1.15 },
  curvy: { S: 0.96, C: 0.86, W: 0.62, H: 1.1, L: 1.04 },
  plus: { S: 1.22, C: 1.15, W: 1.15, H: 1.22, L: 1.28 },
}

const EASE: Record<Fit, number> = { slim: 0.02, regular: 0.06, relaxed: 0.11, oversized: 0.17 }

/* ---------- color ---------- */
const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] }
const shade = (h: string, t: number) => {
  const [r, g, b] = rgb(h); const to = t < 0 ? 0 : 255; const k = Math.abs(t)
  return '#' + [r, g, b].map((v) => Math.round(v + (to - v) * k).toString(16).padStart(2, '0')).join('')
}

/* ---------- geometry ---------- */
type P = [number, number, boolean?] // x, y in head units; third value marks a sharp corner
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function interp(stops: [number, number][], y: number): number {
  if (y <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    const [y1, v1] = stops[i]; const [y0, v0] = stops[i - 1]
    if (y <= y1) return lerp(v0, v1, (y - y0) / (y1 - y0))
  }
  return stops[stops.length - 1][1]
}
/** Right half plus its mirror, as one closed outline. */
const sym = (half: P[]): P[] => [...half, ...half.slice().reverse().map(([x, y, s]) => [-x, y, s] as P)]
const flip = (pts: P[]): P[] => pts.map(([x, y, s]) => [-x, y, s] as P).reverse()

interface Frame { cx: number; top: number; h: number }
/** Smooth closed path through the points; corners marked sharp stay crisp. */
function path(pts: P[], f: Frame): string {
  const X = (p: P) => f.cx + p[0] * f.h, Y = (p: P) => f.top + p[1] * f.h
  const n = pts.length
  let d = `M${X(pts[0]).toFixed(1)} ${Y(pts[0]).toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    const k = 1 / 6
    const c1x = p1[2] ? X(p1) : X(p1) + (X(p2) - X(p0)) * k, c1y = p1[2] ? Y(p1) : Y(p1) + (Y(p2) - Y(p0)) * k
    const c2x = p2[2] ? X(p2) : X(p2) - (X(p3) - X(p1)) * k, c2y = p2[2] ? Y(p2) : Y(p2) - (Y(p3) - Y(p1)) * k
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${X(p2).toFixed(1)} ${Y(p2).toFixed(1)}`
  }
  return d + 'Z'
}
const line = (pts: [number, number][], f: Frame) =>
  pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(f.cx + x * f.h).toFixed(1)} ${(f.top + y * f.h).toFixed(1)}`).join('')

/* ---------- body parts ---------- */
type B = (typeof BODY)[Build]

function armFns(b: B) {
  const w = (y: number) => b.L * Math.max(0.17, 0.36 - (y - 1.6) * 0.065)
  const k = Math.max(0.075, (b.H - 0.05 + w(3.85) - b.S - 0.04) / 2.35)
  const outer = (y: number) => b.S + 0.04 + Math.max(0, y - 1.5) * k
  return { outer, inner: (y: number) => outer(y) - w(y), w }
}

/** One arm or sleeve on the right side, from the shoulder to `end`. */
function armShape(b: B, end: number, e: number): P[] {
  const a = armFns(b)
  const ys = [2.3, 3.0, 3.6].filter((y) => y < end - 0.1)
  return [
    [b.S - 0.18, 1.36], [b.S + 0.03 + e * 0.6, 1.5],
    ...ys.map((y) => [a.outer(y) + e, y] as P),
    [a.outer(end) + e, end, true], [a.inner(end) - e, end, true],
    ...ys.slice().reverse().filter((y) => y > 2.1).map((y) => [a.inner(y) - e, y] as P),
    [a.inner(2.05) - e * 0.5, 2.05], [b.S - 0.34 * b.L, 1.85],
  ]
}

function legFns(b: B) {
  const c = (y: number) => lerp(b.H / 2, 0.3, Math.min(1, Math.max(0, (y - 3.85) / 3.7)))
  const hw = (y: number) => interp([[3.85, b.H / 2 + 0.02], [4.6, 0.42 * b.L], [6.0, 0.27 * b.L], [7.0, 0.22 * b.L], [7.55, 0.16 * b.L]], y)
  return { c, hw }
}

/** Inner edges of the two legs always part below the crotch, so shorts never read as a skirt. */
const gapAt = (y: number) => 0.02 + Math.min(0.1, Math.max(0, y - 4.25) * 0.16)

/** One leg or trouser leg on the right side. `ease` widens it; `straight` holds the width below the knee. */
function legShape(b: B, end: number, ease: (y: number) => number, straight = 0): P[] {
  const l = legFns(b)
  const hw = (y: number) => Math.max(l.hw(y), y > 6 ? l.hw(6) * straight : 0) + ease(y)
  const ys = [4.6, 5.3, 6.0, 6.8].filter((y) => y < end - 0.15)
  return [
    [l.c(3.85) + hw(3.85), 3.85],
    ...ys.map((y) => [l.c(y) + hw(y), y] as P),
    [l.c(end) + hw(end), end, true], [Math.max(gapAt(end), l.c(end) - hw(end)), end, true],
    ...ys.slice().reverse().map((y) => [Math.max(gapAt(y), l.c(y) - hw(y)), y] as P),
    [0.02, 4.25, true],
  ]
}

/* ---------- garment parts ---------- */
interface Layer { fills: P[][]; color: string; details?: (f: Frame) => ReactNode; stroke?: number }

const SHORT_SLEEVE: Partial<Record<Subtype, number>> = { tshirt: 2.55, polo: 2.5 }
const NO_SLEEVE: Subtype[] = ['tank']

function topBody(b: B, g: Garment, hem: number): P[] {
  const e = EASE[g.fit] + (g.subtype === 'hoodie' || g.subtype === 'sweater' ? 0.04 : 0)
  const hip = interp([[3.0, b.W], [3.85, b.H]], hem)
  const tank = g.subtype === 'tank'
  const half: P[] = tank
    ? [[0.27, 1.24, true], [0.47, 1.28, true], [b.C * 0.97, 2.2]]
    : [[0.29, 1.22], [b.S + e * 0.5, 1.47], [b.C + e, 2.08]]
  half.push([b.W + e + 0.03, 3.0], [Math.max(hip, b.W) + e + 0.02, hem, true])
  return [[0, tank ? 1.62 : 1.42], ...half, [0, hem + 0.04], ...flip(half)]
}

function topLayer(b: B, g: Garment, tucked: boolean): { body: Layer; sleeves: Layer | null } {
  const color = g.color
  const hemBy: Partial<Record<Subtype, number>> = { sweater: 4.05, hoodie: 4.2, tank: 4.1, polo: 4.1, tshirt: 4.1 }
  const hem = tucked ? 3.62 : hemBy[g.subtype] ?? 4.15
  const full = topBody(b, g, hem)
  const ribbed = g.subtype === 'sweater' || g.subtype === 'hoodie'
  const dark = shade(color, -0.35)
  const details = (f: Frame) => {
    const L = (pts: [number, number][], w = 1.1, c = dark, dash?: string) =>
      <path d={line(pts, f)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} />
    const collar = (spread: number) => (
      <>
        <path d={path([[0.02, 1.5, true], [0.3, 1.18, true], [0.36 + spread, 1.45, true]], f)} fill={shade(color, 0.12)} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        <path d={path(flip([[0.02, 1.5, true], [0.3, 1.18, true], [0.36 + spread, 1.45, true]]), f)} fill={shade(color, 0.12)} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      </>
    )
    const buttons = (ys: number[]) => ys.map((y) => <circle key={y} cx={f.cx} cy={f.top + y * f.h} r={f.h * 0.035} fill={dark} />)
    switch (g.subtype) {
      case 'tshirt': return L([[-0.29, 1.24], [-0.14, 1.4], [0, 1.44], [0.14, 1.4], [0.29, 1.24]], 2.4, dark, '1 1.6')
      case 'henley': return <>{L([[-0.29, 1.24], [0, 1.44], [0.29, 1.24]], 2.4, dark, '1 1.6')}{L([[0, 1.44], [0, 2.1]])}{buttons([1.6, 1.85])}</>
      case 'polo': return <>{collar(0)}{L([[0, 1.5], [0, 2.05]])}{buttons([1.7, 1.92])}</>
      case 'shirt': case 'oxford_shirt': case 'dress_shirt':
        return <>{collar(0)}{L([[0, 1.5], [0, hem]])}{buttons([1.75, 2.25, 2.75, 3.25].filter((y) => y < hem - 0.1))}
          {g.subtype === 'oxford_shirt' && L([[0.28, 1.95], [0.55, 1.95], [0.55, 2.3], [0.28, 2.3], [0.28, 1.95]], 1)}</>
      case 'sweater': return <>{L([[-0.29, 1.24], [0, 1.44], [0.29, 1.24]], 3, dark, '1 1.4')}{L([[-(b.H + 0.1), hem - 0.06], [b.H + 0.1, hem - 0.06]], 4, dark, '1 1.4')}</>
      case 'hoodie': return <>
        <path d={path(sym([[0, 1.62], [0.32, 1.4], [0.5, 1.2], [0.42, 1.05], [0, 1.18]]), f)} fill={shade(color, -0.12)} stroke={INK} strokeWidth="1.4" />
        {L([[-0.1, 1.5], [-0.12, 2.1]])}{L([[0.1, 1.5], [0.12, 2.1]])}
        {L([[-0.45, 3.35], [-0.55, 3.95], [0.55, 3.95], [0.45, 3.35], [-0.45, 3.35]], 1.1)}
        {L([[-(b.H + 0.1), hem - 0.06], [b.H + 0.1, hem - 0.06]], 4, dark, '1 1.4')}</>
      default: return null
    }
  }
  const body: Layer = { fills: [full], color, details }
  if (NO_SLEEVE.includes(g.subtype)) return { body, sleeves: null }
  const end = SHORT_SLEEVE[g.subtype] ?? 4.02
  const e = EASE[g.fit] + (ribbed ? 0.04 : 0.02)
  const arm = armShape(b, end, e)
  const sleeves: Layer = {
    fills: [arm, flip(arm)], color,
    details: ribbed || end > 3.5 ? (f) => {
      const a = armFns(b)
      const cuff = (s: number) => line([[s * (a.inner(end) - e), end - 0.07], [s * (a.outer(end) + e), end - 0.07]], f)
      return <>{[1, -1].map((s) => <path key={s} d={cuff(s)} stroke={dark} strokeWidth={ribbed ? 3 : 1.1} strokeDasharray={ribbed ? '1 1.4' : undefined} fill="none" />)}</>
    } : undefined,
  }
  return { body, sleeves }
}

function bottomLayer(b: B, g: Garment): Layer {
  const s = g.subtype
  const e = EASE[g.fit] + (s === 'cargo' ? 0.05 : 0)
  const shorts = s === 'shorts' || s === 'training_shorts'
  const end = s === 'training_shorts' ? 4.9 : shorts ? 5.15 : 7.55
  const taper = s === 'joggers'
  const straight = s === 'trousers' || s === 'chinos' ? 0.92 : s === 'cargo' ? 0.98 : s === 'jeans' ? 0.82 : 0
  const ease = (y: number) => (taper ? interp([[4, e + 0.03], [6, e], [7.3, 0.01]], y) : shorts ? e + 0.06 : e)
  const leg = legShape(b, end, ease, straight)
  const waist = 3.52
  const block = sym([[b.W * 1.02 + e, waist, true], [b.H + e + 0.02, 3.92], [b.H + e, 4.2], [0, 4.32]])
  const color = g.color
  const dark = shade(color, -0.4)
  const l = legFns(b)
  return {
    fills: [block, leg, flip(leg)], color,
    details: (f) => {
      const L = (pts: [number, number][], c = dark, w = 1.1, dash?: string) =>
        <path d={line(pts, f)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} />
      return <>
        {L([[-(b.W * 1.02 + e), waist + 0.17], [b.W * 1.02 + e, waist + 0.17]], dark, 1)}
        {!taper && !shorts && L([[0.02, waist + 0.18], [0.02, 4.05], [0.12, 4.2]])}
        {s === 'jeans' && <>{L([[0.18, waist + 0.18], [0.22, 3.95], [0.02, 4.05]], '#d6a45c', 0.9, '2 1.6')}
          {[1, -1].map((k) => <g key={k}>{L([[k * (b.W + e - 0.05), waist + 0.2], [k * (b.W * 0.55), 3.95]], '#d6a45c', 0.9, '2 1.6')}</g>)}</>}
        {(s === 'trousers' || s === 'chinos') && [1, -1].map((k) => <g key={k}>{L([[k * l.c(4.3), 4.3], [k * l.c(end - 0.1), end - 0.1]], shade(color, -0.22), 0.9)}</g>)}
        {s === 'cargo' && [1, -1].map((k) => { const x = k * (l.c(5.2) + l.hw(5.2) * 0.2); const w = 0.26 * k
          return <g key={k}>{L([[x, 5.0], [x + w, 5.0], [x + w, 5.6], [x, 5.6], [x, 5.0]])}</g> })}
        {taper && <>{L([[-(b.W + e), waist + 0.12], [b.W + e, waist + 0.12]], dark, 3.5, '1 1.4')}
          {[1, -1].map((k) => <g key={k}>{L([[k * (l.c(7.42) - l.hw(7.42)), 7.42], [k * (l.c(7.42) + l.hw(7.42) + 0.01), 7.42]], dark, 3.5, '1 1.4')}</g>)}</>}
        {s === 'training_shorts' && [1, -1].map((k) => <g key={k}>{L([[k * (b.H + e + 0.06), 4.0], [k * (l.c(end) + l.hw(end) + e + 0.04), end - 0.02]], shade(color, 0.5), 1.6)}</g>)}
      </>
    },
  }
}

const OUTER_HEM: Partial<Record<Subtype, number>> = {
  coat: 5.7, blazer: 4.5, suit_jacket: 4.5, leather_jacket: 4.0, bomber: 3.95, denim_jacket: 4.0, overshirt: 4.2, cardigan: 4.35,
}
const TAILORED: Subtype[] = ['blazer', 'suit_jacket', 'coat', 'cardigan']

function outerLayer(b: B, g: Garment): { body: Layer; sleeves: Layer } {
  const s = g.subtype
  const e = EASE[g.fit] + 0.09 + (s === 'coat' ? 0.05 : 0)
  const hem = OUTER_HEM[s] ?? 4.2
  const flare = hem > 4.6 ? b.H + 0.12 : interp([[3.0, b.W], [3.85, b.H]], hem)
  const vY = s === 'cardigan' ? 2.75 : s === 'coat' ? 2.85 : 3.05
  const gap = TAILORED.includes(s) ? 0 : 0.13
  const panel: P[] = [
    [0.27, 1.18, true], [b.S + e * 0.5, 1.46], [b.C + e, 2.08], [b.W + e + 0.04, 3.0],
    [flare + e + 0.03, hem, true], [gap - (TAILORED.includes(s) ? 0.05 : 0), hem, true],
    ...(TAILORED.includes(s) ? [[-0.05, vY, true] as P] : [[gap, 1.7, true] as P]),
  ]
  const color = g.color
  const dark = shade(color, -0.4)
  const light = shade(color, 0.14)
  const a = armFns(b)
  const arm = armShape(b, 4.0, EASE[g.fit] + 0.08)
  const body: Layer = {
    fills: [panel, flip(panel)], color,
    details: (f) => {
      const L = (pts: [number, number][], c = dark, w = 1.1, dash?: string) =>
        <path d={line(pts, f)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} />
      const lapel: P[] = [[0.27, 1.18, true], [0.5, 1.55, true], [0.42, 1.75, true], [-0.05, vY, true]]
      return <>
        {(s === 'blazer' || s === 'suit_jacket' || s === 'coat' || s === 'leather_jacket') && [1, -1].map((k) => (
          <path key={k} d={path(k > 0 ? lapel : flip(lapel), f)} fill={light} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        ))}
        {(s === 'blazer' || s === 'suit_jacket') && <>{[vY + 0.25, vY + 0.65].map((y) => <circle key={y} cx={f.cx - 0.08 * f.h} cy={f.top + y * f.h} r={f.h * 0.04} fill={dark} />)}
          {[1, -1].map((k) => <g key={k}>{L([[k * 0.45, 3.95], [k * 0.85, 3.95]], INK, 1.2)}</g>)}</>}
        {s === 'coat' && [3.3, 3.9, 4.5].map((y) => [1, -1].map((k) => <circle key={`${y}${k}`} cx={f.cx + k * 0.22 * f.h} cy={f.top + y * f.h} r={f.h * 0.045} fill={dark} />))}
        {s === 'cardigan' && <>{[3.0, 3.4, 3.8, 4.15].map((y) => <circle key={y} cx={f.cx - 0.07 * f.h} cy={f.top + y * f.h} r={f.h * 0.035} fill={dark} />)}
          {L([[-(flare + e), hem - 0.07], [flare + e, hem - 0.07]], dark, 3.5, '1 1.4')}</>}
        {s === 'bomber' && <>{L([[-(flare + e), hem - 0.08], [flare + e, hem - 0.08]], dark, 4, '1 1.4')}{L([[-0.3, 1.24], [0, 1.4], [0.3, 1.24]], dark, 3.5, '1 1.4')}</>}
        {s === 'denim_jacket' && <>{L([[-(b.C + e), 2.55], [b.C + e, 2.55]], '#d6a45c', 0.9, '2 1.6')}{L([[-(flare + e), hem - 0.12], [flare + e, hem - 0.12]], '#d6a45c', 0.9, '2 1.6')}
          {[1, -1].map((k) => <g key={k}>{L([[k * 0.35, 2.0], [k * 0.7, 2.0], [k * 0.7, 2.35], [k * 0.35, 2.35], [k * 0.35, 2.0]], INK, 1)}</g>)}
          <path d={path([[0.02, 1.5, true], [0.3, 1.16, true], [0.42, 1.45, true]], f)} fill={light} stroke={INK} strokeWidth="1.3" />
          <path d={path(flip([[0.02, 1.5, true], [0.3, 1.16, true], [0.42, 1.45, true]]), f)} fill={light} stroke={INK} strokeWidth="1.3" /></>}
        {s === 'overshirt' && [1, -1].map((k) => <g key={k}>{L([[k * 0.35, 2.0], [k * 0.72, 2.0], [k * 0.72, 2.4], [k * 0.35, 2.4], [k * 0.35, 2.0]], INK, 1)}</g>)}
        {s === 'leather_jacket' && L([[0.2, 1.75], [-0.05, hem - 0.05]], shade(color, 0.35), 1.2)}
      </>
    },
  }
  const sleeves: Layer = {
    fills: [arm, flip(arm)], color,
    details: (f) => <>{[1, -1].map((k) => <path key={k} d={line([[k * (a.inner(4.0) - 0.09), 3.88], [k * (a.outer(4.0) + 0.09), 3.88]], f)}
      stroke={s === 'bomber' || s === 'cardigan' ? dark : shade(color, -0.25)} strokeWidth={s === 'bomber' || s === 'cardigan' ? 3.5 : 1} strokeDasharray={s === 'bomber' || s === 'cardigan' ? '1 1.4' : undefined} fill="none" />)}</>,
  }
  return { body, sleeves }
}

function shoeLayer(b: B, g: Garment): Layer {
  const l = legFns(b)
  const c = l.c(7.55)
  const s = g.subtype
  const topY = s === 'boots' ? 6.85 : s === 'sandals' ? 7.86 : 7.45
  const w = (s === 'boots' ? 0.23 : 0.19) * b.L
  const shoe: P[] = [
    [c - w, topY, true], [c + w, topY, true], [c + w + 0.05, 7.72], [c + 0.33, 7.9], [c + 0.31, 8.05, true], [c - 0.23, 8.05, true], [c - 0.27, 7.86],
  ]
  const color = g.color
  const sole = s === 'sneakers' || s === 'running_shoes' ? '#f1f1ee' : s === 'sandals' ? '#b99a73' : '#262626'
  return {
    fills: [shoe, flip(shoe)], color,
    details: (f) => <>{[1, -1].map((k) => (
      <g key={k}>
        <path d={line([[k * (c - 0.22), 7.99], [k * (c + 0.3), 7.99]], f)} stroke={sole} strokeWidth={f.h * 0.12} strokeLinecap="round" />
        {(s === 'sneakers' || s === 'running_shoes' || s === 'derbies' || s === 'oxfords') &&
          <path d={line([[k * (c - 0.06), 7.55], [k * (c + 0.06), 7.55], [k * (c - 0.06), 7.65], [k * (c + 0.06), 7.65]], f)} stroke={shade(color, s === 'sneakers' ? -0.3 : 0.4)} strokeWidth="0.9" fill="none" />}
        {s === 'sandals' && <path d={line([[k * (c - 0.18), 7.7], [k * (c + 0.2), 7.7]], f)} stroke={color} strokeWidth={f.h * 0.09} strokeLinecap="round" />}
      </g>
    ))}</>,
  }
}

function bodyLayers(b: B): { core: Layer; arms: Layer } {
  const l = legFns(b)
  const torso = sym([[0.2, 1.0], [0.23, 1.3], [b.S * 0.6, 1.38], [b.S, 1.52], [b.C, 2.1], [b.W, 3.0], [b.H, 3.85], [b.H * 0.96, 4.15], [0, 4.25]])
  const leg = legShape(b, 7.56, () => 0)
  const c = l.c(7.55)
  const foot: P[] = [[c - 0.15, 7.45, true], [c + 0.15, 7.45, true], [c + 0.28, 7.9], [c + 0.26, 8.02, true], [c - 0.2, 8.02, true], [c - 0.23, 7.88]]
  const arm = armShape(b, 4.05, 0)
  const a = armFns(b)
  const hand = (k: number): P[] => {
    const hx = (a.outer(4.05) + a.inner(4.05)) / 2, r = 0.12 * b.L
    return [[hx - r, 4.0], [hx + r, 4.0], [hx + r * 1.1, 4.3], [hx, 4.6], [hx - r * 1.1, 4.3]].map(([x, y]) => [k * x, y] as P)
  }
  return {
    core: { fills: [torso, leg, flip(leg), foot, flip(foot)], color: MANNEQUIN },
    arms: { fills: [arm, flip(arm), hand(1), hand(-1).reverse()], color: MANNEQUIN },
  }
}

/* ---------- render ---------- */
function Draw({ layer, f, id }: { layer: Layer; f: Frame; id: string }) {
  const ds = layer.fills.map((p) => path(p, f))
  return (
    <g>
      {ds.map((d, i) => <path key={`o${i}`} d={d} fill={INK} stroke={INK} strokeWidth={layer.stroke ?? 2.4} strokeLinejoin="round" />)}
      {ds.map((d, i) => <path key={`f${i}`} d={d} fill={layer.color} />)}
      <clipPath id={id}>{ds.map((d, i) => <path key={i} d={d} />)}</clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={f.cx + f.h * 0.15} y={0} width={f.h * 4} height={f.top + f.h * 9} fill="#000" opacity="0.07" />
        <rect x={f.cx - f.h * 4} y={0} width={f.h * 3.55} height={f.top + f.h * 9} fill="#fff" opacity="0.06" />
      </g>
      {layer.details?.(f)}
    </g>
  )
}

const TUCK_TOPS: Subtype[] = ['dress_shirt', 'oxford_shirt', 'shirt', 'polo']
const TUCK_BOTTOMS: Subtype[] = ['trousers', 'chinos']

export function Figure({ outfit, build, heightCm, className }: { outfit: Outfit; build: Build; heightCm: number; className?: string }) {
  const uid = useId().replace(/[:«»]/g, '')
  const b = BODY[build]
  const ground = 500
  const h = (465 * Math.min(205, Math.max(140, heightCm))) / 205 / 8
  const f: Frame = { cx: 130, top: ground - 8 * h, h }
  const tucked = TUCK_TOPS.includes(outfit.top.subtype) && TUCK_BOTTOMS.includes(outfit.bottom.subtype) && Boolean(outfit.outerwear)
  const body = bodyLayers(b)
  const top = topLayer(b, outfit.top, tucked)
  const outer = outfit.outerwear ? outerLayer(b, outfit.outerwear) : null
  const order: Layer[] = [
    body.core, shoeLayer(b, outfit.shoes),
    ...(tucked ? [top.body] : []), bottomLayer(b, outfit.bottom), ...(tucked ? [] : [top.body]),
    ...(outer ? [outer.body] : []), body.arms, ...(top.sleeves ? [top.sleeves] : []), ...(outer ? [outer.sleeves] : []),
  ]
  const names = [outfit.outerwear, outfit.top, outfit.bottom, outfit.shoes].filter(Boolean).map((g) => g!.name.toLowerCase())
  return (
    <svg viewBox="0 0 260 520" role="img" aria-label={`Sketch of a ${build} build, ${heightCm} cm, wearing ${names.join(', ')}`} className={className}>
      <ellipse cx={f.cx} cy={ground + 3} rx={h * 1.4} ry={h * 0.14} fill={INK} opacity="0.08" />
      <g stroke={INK} strokeOpacity="0.35" strokeWidth="1">
        <line x1="18" y1={f.top} x2="18" y2={ground} />
        <line x1="12" y1={f.top} x2="24" y2={f.top} />
        <line x1="12" y1={ground} x2="24" y2={ground} />
      </g>
      <text x="28" y={f.top + 4} fontSize="11" fontFamily="var(--font-mono)" fill={INK} fillOpacity="0.6">{heightCm} cm</text>
      <ellipse cx={f.cx} cy={f.top + 0.5 * h} rx={0.36 * h} ry={0.5 * h} fill={MANNEQUIN} stroke={INK} strokeWidth="2.2" />
      {order.map((layer, i) => <Draw key={i} layer={layer} f={f} id={`${uid}l${i}`} />)}
    </svg>
  )
}
