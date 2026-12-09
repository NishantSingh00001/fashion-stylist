import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CATALOG, SUBTYPES } from '@/engine'
import type { Build, Garment, Subtype } from '@/engine'
import { Figure } from './Figure'

const g = (subtype: Subtype, fit: Garment['fit'] = 'regular'): Garment =>
  ({ id: subtype, name: subtype, subtype, category: SUBTYPES[subtype].category, color: '#4a6786', pattern: 'solid', fit, owned: false })
const of = (cat: Garment['category']) => (Object.keys(SUBTYPES) as Subtype[]).filter((s) => SUBTYPES[s].category === cat)

describe('Figure', () => {
  it('draws every garment type on every build without NaN', () => {
    const builds: Build[] = ['slim', 'athletic', 'average', 'broad', 'curvy', 'plus']
    for (const build of builds) for (const top of of('top')) for (const bottom of of('bottom')) {
      const outer = of('outerwear')[(top.length + bottom.length) % of('outerwear').length]
      const shoes = of('shoes')[top.length % of('shoes').length]
      const svg = renderToStaticMarkup(<Figure outfit={{ top: g(top), bottom: g(bottom, 'relaxed'), shoes: g(shoes), outerwear: g(outer) }} build={build} heightCm={175} />)
      expect(svg).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
  it('draws a taller person taller', () => {
    const outfit = { top: CATALOG.find((c) => c.subtype === 'tshirt')!, bottom: CATALOG.find((c) => c.subtype === 'jeans')!, shoes: CATALOG.find((c) => c.subtype === 'sneakers')! }
    const headTop = (cm: number) => Number(/<line x1="12" y1="([\d.]+)"/.exec(renderToStaticMarkup(<Figure outfit={outfit} build="average" heightCm={cm} />))![1])
    expect(headTop(190)).toBeLessThan(headTop(160))
  })
})
