import { useRef } from 'react'
import type { ReactNode, RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

export const RM = '(prefers-reduced-motion: no-preference)'

/** Headline whose lines slide up out of a mask. Plays on load or when scrolled to. */
export function Reveal({
  as = 'h2', children, className, onLoad = false, delay = 0,
}: { as?: 'h1' | 'h2' | 'h3' | 'p'; children: ReactNode; className?: string; onLoad?: boolean; delay?: number }) {
  const ref = useRef<HTMLElement>(null)
  const Tag = as as 'h2'
  useGSAP(() => {
    const el = ref.current
    if (!el) return
    const mm = gsap.matchMedia()
    mm.add(RM, () => {
      let split: SplitText | undefined
      let dead = false
      document.fonts.ready.then(() => {
        if (dead) return
        split = SplitText.create(el, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay,
              ...(onLoad ? {} : { scrollTrigger: { trigger: el, start: 'top 85%', once: true } }),
            }),
        })
      })
      return () => { dead = true; split?.revert() }
    })
    return () => mm.revert()
  }, { scope: ref })
  return <Tag ref={ref as RefObject<HTMLHeadingElement>} className={className}>{children}</Tag>
}

/** Paragraph whose words light up as the reader scrolls past. */
export function WordScrub({ children, className }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useGSAP(() => {
    const el = ref.current
    if (!el) return
    const mm = gsap.matchMedia()
    mm.add(RM, () => {
      let split: SplitText | undefined
      let dead = false
      document.fonts.ready.then(() => {
        if (dead) return
        split = SplitText.create(el, { type: 'words', autoSplit: true, onSplit: (self) =>
          gsap.fromTo(self.words, { opacity: 0.16 }, {
            opacity: 1, ease: 'none', stagger: 0.12,
            scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: true },
          }) })
      })
      return () => { dead = true; split?.revert() }
    })
    return () => mm.revert()
  }, { scope: ref })
  return <p ref={ref} className={className}>{children}</p>
}

/** Children matching `selector` rise into place when the section is scrolled to. */
export function useRise(scope: RefObject<HTMLElement | null>, selector: string) {
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add(RM, () => {
      gsap.from(selector, {
        y: 40, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.12,
        scrollTrigger: { trigger: scope.current, start: 'top 80%', once: true },
      })
    })
    return () => mm.revert()
  }, { scope })
}

/** Letters roll upward on hover, in the site's easing curve. */
export function RollText({ text }: { text: string }) {
  const chars = [...text]
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex">
        {chars.map((c, i) => {
          const ch = c === ' ' ? ' ' : c
          const delay = `${i * 14}ms`
          return (
            <span key={i} className="relative inline-block overflow-hidden">
              <span className="block transition-transform duration-500 ease-site group-hover:-translate-y-full group-focus-visible:-translate-y-full" style={{ transitionDelay: delay }}>{ch}</span>
              <span className="absolute inset-0 block translate-y-full transition-transform duration-500 ease-site group-hover:translate-y-0 group-focus-visible:translate-y-0" style={{ transitionDelay: delay }}>{ch}</span>
            </span>
          )
        })}
      </span>
    </>
  )
}
