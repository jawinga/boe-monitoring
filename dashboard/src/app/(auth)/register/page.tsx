'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { createUserProfile } from './actions'

interface GestoriaOption {
  id: string
  name: string
}

export default function RegisterPage() {
  const router = useRouter()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [gestoriaId, setGestoriaId] = useState('')
  const [gestorias, setGestorias] = useState<GestoriaOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function loadGestorias() {
      try {
        const res = await fetch('/api/gestorias')
        if (res.ok) {
          const data = await res.json()
          setGestorias(data)
        }
      } catch {
        // Gestorias will show empty
      }
    }
    loadGestorias()
  }, [])

  const passwordRules = [
    { test: (p: string) => p.length >= 8, label: 'LONG: > 8 CHARS' },
    { test: (p: string) => /[A-Z]/.test(p), label: 'UPPERCASE_CHAR' },
    { test: (p: string) => /[0-9]/.test(p), label: 'NUMERAL_VAL' },
  ]

  const passwordValid = passwordRules.every((r) => r.test(password))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!gestoriaId) {
      setError('REQUERIDO: SELECCIÓN DE FIRMA.')
      setLoading(false)
      return
    }

    if (!passwordValid) {
      setError('ERROR: INCUMPLIMIENTO PROTOCOLO DE CLAVE.')
      setLoading(false)
      return
    }

    const supabase = createSupabaseBrowserClient()
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    if (!data.user) {
      setError('ERROR CRÍTICO: FALLO DE PLATAFORMA. REINTENTAR.')
      setLoading(false)
      return
    }

    const result = await createUserProfile({
      authUserId: data.user.id,
      email,
      fullName,
      gestoriaId,
    })

    if (result.error) {
      setError(result.error)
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
           Registro / Alta Nueva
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
           <label htmlFor="fullName" className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1.5">
             Identidad_Operador
           </label>
           <input
             id="fullName"
             type="text"
             required
             value={fullName}
             onChange={(e) => setFullName(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 font-mono text-sm text-text-primary outline-none transition-colors uppercase"
             placeholder="IGNACIO MONTES"
           />
         </div>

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
             minLength={8}
             value={password}
             onChange={(e) => setPassword(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 font-mono text-sm text-text-primary outline-none tracking-widest transition-colors mb-2"
             placeholder="••••••••"
           />
           {password.length > 0 && (
             <div className="bg-bg-primary p-2 border border-border-light">
               <ul className="space-y-1">
                 {passwordRules.map((rule) => (
                   <li
                     key={rule.label}
                     className={`font-mono text-[9px] uppercase tracking-widest ${rule.test(password) ? 'text-accent-success font-bold' : 'text-text-muted'}`}
                   >
                     {rule.test(password) ? '[V]' : '[X]'} {rule.label}
                   </li>
                 ))}
               </ul>
             </div>
           )}
         </div>

         <div>
           <label htmlFor="gestoria" className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1.5">
             Firma_Asignada
           </label>
           <select
             id="gestoria"
             required
             value={gestoriaId}
             onChange={(e) => setGestoriaId(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 font-mono text-sm text-text-primary outline-none transition-colors cursor-pointer"
           >
             <option value="">— SELECCIONE ORG. —</option>
             {gestorias.map((g) => (
               <option key={g.id} value={g.id}>
                 {g.name}
               </option>
             ))}
           </select>
         </div>

         <button
           type="submit"
           disabled={loading}
           className="w-full bg-text-primary text-bg-elevated font-mono text-sm font-bold uppercase tracking-widest py-3 border border-text-primary hover:bg-bg-elevated hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50 mt-4"
         >
           {loading ? 'EFECTUANDO...' : 'REGISTRAR OPERADOR'}
         </button>
       </form>

       <div className="mt-8 pt-6 border-t border-dashed border-border-light text-center">
         <p className="font-mono text-[10px] tracking-widest text-text-secondary uppercase">
           ¿CREDENCIAL ACTIVA? <br />
           <a href="/login" className="text-text-primary font-bold border-b border-text-primary hover:border-transparent transition-colors mt-2 inline-block">
             PORTAL DE ACCESO
           </a>
         </p>
       </div>
    </div>
  )
}
