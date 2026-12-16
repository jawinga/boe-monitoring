import { redirect } from 'next/navigation'
import { Fraunces, Inter, JetBrains_Mono } from 'next/font/google'
import { getAuthUser } from '@/lib/auth'
import { sql } from '@/lib/db'
import Shell from '@/components/midnight/Shell'
import './midnight.css'

const serif = Fraunces({ subsets: ['latin'], variable: '--font-d-serif', axes: ['opsz', 'SOFT'], display: 'swap' })
const sans = Inter({ subsets: ['latin'], variable: '--font-d-sans', display: 'swap' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-d-mono', display: 'swap' })

export const metadata = {
  title: 'Opeflux — Cola de acciones',
  description: 'Monitor normativo BOE · cola de acciones por cliente',
}

export default async function MidnightLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  return (
    <div className={`midnight ${serif.variable} ${sans.variable} ${mono.variable}`}>
      <Shell
        user={{ email: user.email, fullName: user.fullName, role: user.role }}
        demoData={!sql}
      >
        {children}
      </Shell>
    </div>
  )
}
