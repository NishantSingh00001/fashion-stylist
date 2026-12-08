import { TextEffect } from '@/components/motion-primitives/text-effect'

/** Placeholder shell while the intake and results UI is built. */
export default function App() {
  return (
    <main className="relative grid min-h-dvh place-items-center px-6">
      <div
        aria-hidden
        className="fixed inset-0 -z-10 bg-[url('/bg-waves.svg')] bg-cover bg-bottom bg-no-repeat"
      />
      <TextEffect
        as="h1"
        per="word"
        preset="fade-in-blur"
        className="max-w-3xl text-center font-display text-5xl text-ink sm:text-7xl"
      >
        Stop scrolling. Start wearing.
      </TextEffect>
    </main>
  )
}
