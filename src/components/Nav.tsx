import { useEffect, useState } from 'react'
import { clsx } from 'clsx'
import { RollText } from '@/lib/motion'
import { scrollToId } from './SmoothScroll'

const link = 'group hidden text-sm sm:inline-flex'

export function Nav() {
  const [solid, setSolid] = useState(false)
  useEffect(() => {
    const on = () => setSolid(window.scrollY > window.innerHeight * 0.8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={clsx('fixed inset-x-0 top-0 z-50 flex items-center justify-between px-8 py-5 transition-colors duration-300', solid && 'border-b border-ink/10 bg-mist')}>
      <a href="#top" className="text-xl font-medium tracking-tight">Atelier</a>
      <nav aria-label="Main" className="flex items-center gap-8">
        <button type="button" className={link} onClick={() => scrollToId('how')}><RollText text="How it works" /></button>
        <button type="button" className={link} onClick={() => scrollToId('closet')}><RollText text="Closet" /></button>
        <button type="button" className={link} onClick={() => scrollToId('engine')}><RollText text="Engine" /></button>
        <button type="button" onClick={() => scrollToId('stylist')} className="group inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm text-mist">
          <RollText text="Start styling" />
        </button>
      </nav>
    </header>
  )
}
