import { notFound } from 'next/navigation'
import DesignPreview from './DesignPreview'

export const metadata = { title: 'Design system — La Mesa', robots: { index: false, follow: false } }

export default function DesignPage() {
  // Defence in depth: middleware only lets this through outside production.
  if (process.env.NODE_ENV === 'production') notFound()
  return <DesignPreview />
}
