import type { Metadata } from 'next'
import LandingNav from '@/components/landing/LandingNav'
import Hero from '@/components/landing/Hero'
import TodayStrip from '@/components/landing/TodayStrip'
import Problem from '@/components/landing/Problem'
import HowItWorks from '@/components/landing/HowItWorks'
import SectorDemo from '@/components/landing/SectorDemo'
import NotThis from '@/components/landing/NotThis'
import Faq from '@/components/landing/Faq'
import Pricing from '@/components/landing/Pricing'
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
        <Problem />
        <HowItWorks />
        <SectorDemo />
        <NotThis />
        <Faq />
        <Pricing />
        {/* Phase 4: #ayudas */}
      </main>
      <LandingFooter />
    </div>
  )
}
