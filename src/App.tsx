import { TextEffect } from '@/components/motion-primitives/text-effect'

/** Placeholder shell while the intake and results UI is built. */
export default function App() {
  return (
    <main className="relative grid min-h-dvh place-items-center px-6">
      <div
        aria-hidden
        className="fixed inset-0 -z-10 bg-[url('/bg-waves.svg')] bg-cover bg-bottom bg-no-repeat"
      />
      <div className="max-w-3xl">
        <TextEffect
          as="h1"
          per="word"
          preset="slide"
          className="font-display text-5xl leading-[1.05] text-ink sm:text-7xl"
        >
          Know what to wear, and why it works.
        </TextEffect>
        <p className="mt-6 max-w-xl text-lg text-ink-soft">
          Tell it the occasion and your build. It returns outfits scored by stylist rules, with the reasons shown.
        </p>
      </div>
    </main>
  )
}
