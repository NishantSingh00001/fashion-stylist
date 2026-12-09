import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import type { Garment } from '@/engine'
import { FlatLay } from './FlatLay'
import { Reveal, RM, RollText } from '@/lib/motion'
import { scrollToId } from './SmoothScroll'

const g = (id: string, name: string, subtype: Garment['subtype'], category: Garment['category'], color: string): Garment =>
  ({ id, name, subtype, category, color, pattern: 'solid', fit: 'regular', owned: false })

const SHIRT = g('h1', 'Light blue oxford shirt', 'oxford_shirt', 'top', '#bcd3ea')
const JEANS = g('h2', 'Navy jeans', 'jeans', 'bottom', '#1f2a44')
const SHOES = g('h3', 'Black derbies', 'derbies', 'shoes', '#1c1c1c')

const tag = 'absolute whitespace-nowrap rounded border border-ink/60 bg-white/50 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide'

export function Hero() {
  const root = useRef<HTMLElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(RM, () => {
      gsap.from('[data-hero-sub]', { y: 24, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.7, stagger: 0.12 })
      gsap.from('[data-shard]', { opacity: 0, duration: 1.4, ease: 'power2.out', delay: 0.2, stagger: 0.15 })
      gsap.from('[data-garment]', { scale: 0.7, opacity: 0, y: 40, duration: 1.2, ease: 'back.out(1.4)', delay: 0.5, stagger: 0.15 })
      const move = (e: MouseEvent) => {
        const r = root.current!.getBoundingClientRect()
        const nx = (e.clientX - r.left) / r.width - 0.5
        const ny = (e.clientY - r.top) / r.height - 0.5
        gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((el) => {
          const d = Number(el.dataset.depth)
          gsap.to(el, { x: nx * d, y: ny * d, duration: 1.2, ease: 'power3.out', overwrite: 'auto' })
        })
      }
      window.addEventListener('mousemove', move)
      return () => window.removeEventListener('mousemove', move)
    })
    return () => mm.revert()
  }, { scope: root })

  return (
    <section ref={root} className="relative mx-4 mt-4 min-h-[92dvh] overflow-hidden rounded-2xl bg-[linear-gradient(115deg,#f8e6b8_0%,#f6cd8c_46%,#ee9f5c_100%)]">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 hidden h-full w-full lg:block">
        <polygon data-shard points="58,0 78,0 74,31 50,38" fill="#fff" fillOpacity="0.2" />
        <polygon data-shard points="78,0 100,0 100,28 74,31" fill="#e8812f" fillOpacity="0.22" />
        <polygon data-shard points="50,38 74,31 100,28 100,100 34,100" fill="#fff" fillOpacity="0.1" />
        <g data-shard fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke">
          <path d="M58 0 L50 38 L34 100" vectorEffect="non-scaling-stroke" />
          <path d="M50 38 L100 28" vectorEffect="non-scaling-stroke" />
          <path d="M78 0 L74 31" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      <div className="relative z-10 flex min-h-[92dvh] flex-col justify-between p-6 pt-28 sm:p-10 sm:pt-32">
        <Reveal as="h1" onLoad delay={0.15} className="max-w-[14ch] text-5xl leading-[0.98] sm:text-6xl lg:text-7xl">
          Know what to wear, and why it works.
        </Reveal>
        <div className="max-w-md space-y-6">
          <p data-hero-sub className="text-lg leading-snug">
            Pick the occasion and your build. The stylist returns outfits scored by rules, with the reasons spelled out.
          </p>
          <button
            data-hero-sub
            type="button"
            onClick={() => scrollToId('stylist')}
            className="group inline-flex h-12 items-center rounded-lg bg-ink px-6 text-base text-mist"
          >
            <RollText text="Start styling" />
          </button>
        </div>
      </div>

      <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
        <div data-depth="30" className="absolute right-[34%] top-[8%] hidden w-[17%] lg:block">
          <div data-garment className="drop-shadow-[0_20px_24px_rgba(120,60,10,0.25)]"><FlatLay garment={SHIRT} className="w-full" /></div>
          <span className={`${tag} -bottom-2 left-1/2 -translate-x-1/2`}>Oxford shirt</span>
        </div>
        <div data-depth="-24" className="absolute right-[10%] top-[40%] w-[26%] sm:top-[34%] sm:w-[22%] lg:right-[12%] lg:top-[30%] lg:w-[22%]">
          <div data-garment className="drop-shadow-[0_24px_28px_rgba(120,60,10,0.3)]"><FlatLay garment={JEANS} className="w-full" /></div>
          <span className={`${tag} bottom-1 left-0`}>Navy jeans</span>
        </div>
        <div data-depth="40" className="absolute left-[12%] top-[44%] w-[32%] sm:left-auto sm:right-[40%] sm:top-[48%] sm:w-[20%] lg:bottom-[10%] lg:top-auto lg:right-[36%] lg:w-[15%]">
          <div data-garment className="drop-shadow-[0_18px_20px_rgba(120,60,10,0.3)]"><FlatLay garment={SHOES} className="w-full" /></div>
          <span className={`${tag} -top-3 left-0`}>Derbies</span>
        </div>
      </div>
    </section>
  )
}
