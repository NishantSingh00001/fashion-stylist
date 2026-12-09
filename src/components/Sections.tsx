import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { CATALOG, OCCASIONS, SUBTYPES } from '@/engine'
import { BUILDS } from '@/lib/options'
import { Reveal, RM, WordScrub, useRise, RollText } from '@/lib/motion'
import { scrollToId } from './SmoothScroll'

const FACTS = [
  { n: Object.keys(OCCASIONS).length, label: 'Occasions covered' },
  { n: BUILDS.length, label: 'Body builds understood' },
  { n: Object.keys(SUBTYPES).length, label: 'Garment types in the rules' },
  { n: CATALOG.length, label: 'Starter pieces to complete a look' },
]

export function Facts() {
  const ref = useRef<HTMLUListElement>(null)
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(RM, () => {
      gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
        const end = Number(el.dataset.count)
        const o = { v: 0 }
        el.textContent = '0'
        gsap.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = String(Math.round(o.v)) },
          scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
      })
    })
    return () => mm.revert()
  }, { scope: ref })
  return (
    <ul ref={ref} className="mx-4 mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-ink/10 lg:grid-cols-4">
      {FACTS.map((f) => (
        <li key={f.label} className="bg-surface px-6 py-10 sm:px-10">
          <p className="font-mono text-5xl tracking-tight tabular-nums" data-count={f.n}>{f.n}</p>
          <p className="mt-3 text-sm text-ink-soft">{f.label}</p>
        </li>
      ))}
    </ul>
  )
}

export function Statement() {
  return (
    <section id="how" className="mx-auto max-w-5xl px-6 py-40 sm:px-10">
      <WordScrub className="text-3xl leading-[1.15] tracking-tight sm:text-5xl lg:text-6xl">
        Your closet holds the pieces. The stylist rules decide which ones belong together, and tell you why in plain words.
      </WordScrub>
    </section>
  )
}

const CAPS = [
  { title: 'Styling engine', body: 'Scores every outfit on occasion, colour, fit, build, weather and skin tone. Fixed rules decide, so the same inputs give the same answer every time.', status: 'Ready' },
  { title: 'Closet matching', body: 'Tell it what you own. It finds the closest match for each piece in an outfit and shows what is missing.', status: 'Engine ready' },
  { title: 'Outfit visualizer', body: 'A sketch figure drawn to your build, wearing the outfit, so you can see the proportions before you leave.', status: 'In development' },
]

export function Capabilities() {
  const ref = useRef<HTMLElement>(null)
  useRise(ref, '[data-cap]')
  return (
    <section id="engine" ref={ref} className="mx-auto max-w-6xl px-6 pb-32 pt-28 sm:px-10">
      <Reveal className="max-w-2xl text-4xl leading-tight sm:text-5xl">Three parts. One set of rules behind them.</Reveal>
      <div className="mt-14 grid gap-px bg-ink/15 md:grid-cols-3">
        {CAPS.map((c) => (
          <div key={c.title} data-cap className="bg-mist py-8 md:pr-10 md:pt-8 md:[&:not(:first-child)]:pl-8">
            <p className="font-mono text-xs uppercase tracking-wide text-ink-soft">{c.status}</p>
            <h3 className="mt-6 text-2xl tracking-tight">{c.title}</h3>
            <p className="mt-3 leading-relaxed text-ink-soft">{c.body}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="relative mx-4 mb-4 mt-24 overflow-hidden rounded-2xl bg-[#eceef1] bg-[url('/bg-waves.svg')] bg-cover bg-bottom px-6 pb-10 pt-24 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-3xl text-4xl leading-[1.05] sm:text-6xl">Get dressed in seconds, not hours of scrolling.</Reveal>
        <button type="button" onClick={() => scrollToId('stylist')} className="group mt-10 inline-flex h-12 items-center rounded-lg bg-ink px-6 text-base text-mist">
          <RollText text="Start styling" />
        </button>
        <div className="mt-24 grid gap-10 border-t border-ink/15 pt-8 text-sm sm:grid-cols-3">
          <div><p className="font-mono text-xs uppercase tracking-wide text-ink-soft">Today</p><p className="mt-3">Outfits from rules, flat-lay drawings, surprise me.</p></div>
          <div><p className="font-mono text-xs uppercase tracking-wide text-ink-soft">Next</p><p className="mt-3">Closet upload and matching, outfit visualizer.</p></div>
          <div><p className="font-mono text-xs uppercase tracking-wide text-ink-soft">Atelier</p><p className="mt-3">Working name. Built by Nishant Singh.</p></div>
        </div>
      </div>
    </footer>
  )
}
