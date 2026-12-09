import { Nav } from '@/components/Nav'
import { Hero } from '@/components/Hero'
import { Stylist } from '@/components/Stylist'
import { Capabilities, Facts, Footer, Statement } from '@/components/Sections'
import { SmoothScroll } from '@/components/SmoothScroll'

export default function App() {
  return (
    <div id="top">
      <SmoothScroll />
      <Nav />
      <main>
        <Hero />
        <Facts />
        <Statement />
        <Stylist />
        <Capabilities />
      </main>
      <Footer />
    </div>
  )
}
