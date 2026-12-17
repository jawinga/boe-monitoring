import type { Metadata } from 'next'
import LandingNav from '@/components/landing/LandingNav'
import Hero from '@/components/landing/Hero'
import TodayStrip from '@/components/landing/TodayStrip'
import LandingFooter from '@/components/landing/LandingFooter'
import { fetchTodayFigures } from '@/lib/landing-stats'
import './landing.css'

// Static page, regenerated hourly so the figures pick up the 7:45 pipeline run.
export const revalidate = 3600

export const metadata: Metadata = {
  title: 'La Mesa — Tu mañana, en orden.',
  description:
    'Cada día, La Mesa lee el Boletín Oficial, lo cruza con tu cartera de clientes y te deja las cartas listas para aprobar.',
}

export default async function LandingPage() {
  const figures = await fetchTodayFigures()
  return (
    <div className="lp">
      <LandingNav />
      <main id="main-content">
        <Hero />
        <TodayStrip figures={figures} />
        {/* Phase 2+: #como-funciona, #pruebalo, #ayudas, #precio, #preguntas */}
      </main>
      <LandingFooter />
    </div>
  )
}
