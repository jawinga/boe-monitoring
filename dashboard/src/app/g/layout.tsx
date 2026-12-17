import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth'
import MesaNav from '@/components/mesa/MesaNav'
import './mesa.css'

export const metadata = {
  title: 'La Mesa',
}

export default async function MesaLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  return (
    <div className="mesa">
      <header className="mesa-bar">
        <div className="mesa-wrap mesa-bar-inner">
          <Link href="/g" className="mesa-brand" aria-label="La Mesa, inicio">
            <img src="/brand/la-mesa-light.svg" alt="" width={58} height={28} style={{ display: 'block', height: 28, width: 'auto' }} />
          </Link>
          <MesaNav user={{ email: user.email, fullName: user.fullName, role: user.role }} />
        </div>
      </header>
      {children}
    </div>
  )
}
