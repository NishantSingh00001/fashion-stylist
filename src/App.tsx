import { Nav } from '@/components/Nav'
import { Hero } from '@/components/Hero'
import { Stylist } from '@/components/Stylist'
import { Capabilities, Facts, Footer, Statement } from '@/components/Sections'
import { Closet } from '@/components/Closet'
import { useCloset } from '@/lib/useCloset'
import { SmoothScroll } from '@/components/SmoothScroll'

export default function App() {
  const closet = useCloset()
  return (
    <div id="top">
      <SmoothScroll />
      <Nav />
      <main>
        <Hero />
        <Facts />
        <Statement />
        <Stylist closet={closet.items} />
        <Closet closet={closet} />
        <Capabilities />
      </main>
      <Footer />
    </div>
  )
}
