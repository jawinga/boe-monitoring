import { redirect } from 'next/navigation'
import './e.css'
import { getAuthUser } from '@/lib/auth'
import ENav from './_components/ENav'

export const metadata = {
  title: 'Opeflux — Versión E',
}

// Version E — Clean SaaS. Lives under /e and never touches the other versions.
export default async function VersionELayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  return (
    <div className="ve min-h-screen bg-white">
      <ENav name={user.fullName} email={user.email} />
      <main id="main-content" className="mx-auto max-w-[1120px] px-5 py-10 sm:px-8 sm:py-14">
        {children}
      </main>
      <footer className="mx-auto max-w-[1120px] px-5 pb-12 text-sm text-ve-muted sm:px-8">
        Opeflux · Datos del BOE, fuente oficial.
      </footer>
    </div>
  )
}
