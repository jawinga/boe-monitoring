'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('CREDENCIALES DENEGADAS. VERIFIQUE IDENTIDAD.')
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="w-full max-w-sm border-[3px] border-border-heavy bg-bg-elevated shadow-[16px_16px_0_0_rgba(10,10,10,1)] p-8 relative">
       {/* Decorative Lines */}
       <div className="absolute top-0 left-0 w-full h-[6px] bg-text-primary"></div>
       
       {/* Logo section */}
       <div className="mb-10 text-left border-b-2 border-border-heavy pb-6">
         <div className="font-mono text-[10px] font-bold text-text-secondary mb-2 tracking-widest uppercase">
           Acceso Restringido
         </div>
         <h1 className="font-serif text-4xl font-bold tracking-tight text-text-primary">
            OPE<span className="font-italic opacity-70">FLUX</span>
         </h1>
       </div>

       <form onSubmit={handleSubmit} className="space-y-6">
         {error && (
           <div className="font-mono text-xs font-bold text-accent-danger border border-accent-danger p-3 bg-accent-danger-bg uppercase tracking-wide">
             [!] {error}
           </div>
         )}

         <div>
           <label htmlFor="email" className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1.5">
             Identificador_Email
           </label>
           <input
             id="email"
             type="email"
             required
             value={email}
             onChange={(e) => setEmail(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 font-mono text-sm text-text-primary outline-none transition-colors"
             placeholder="operador@firma.es"
           />
         </div>

         <div>
           <label htmlFor="password" className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1.5">
             Clave_Acceso
           </label>
           <input
             id="password"
             type="password"
             required
             value={password}
             onChange={(e) => setPassword(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 font-mono text-sm text-text-primary outline-none tracking-widest transition-colors"
             placeholder="••••••••"
           />
         </div>

         <button
           type="submit"
           disabled={loading}
           className="w-full bg-text-primary text-bg-elevated font-mono text-sm font-bold uppercase tracking-widest py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer mt-4"
         >
           {loading ? 'VERIFICANDO...' : 'INICIAR SESIÓN'}
         </button>
       </form>

       <div className="mt-8 pt-6 border-t border-dashed border-border-light text-center">
         <p className="font-mono text-[10px] tracking-widest text-text-secondary uppercase">
           ¿SIN IDENTIFICADOR? <br />
           <a href="/register" className="text-text-primary font-bold border-b border-text-primary hover:border-transparent transition-colors mt-2 inline-block">
             SOLICITAR ALTA
           </a>
         </p>
       </div>
    </div>
  )
}
