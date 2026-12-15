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
  const [showPassword, setShowPassword] = useState(false)
  const [info, setInfo] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)

    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('Comprueba el correo y la contraseña, o restablece la contraseña.')
      setLoading(false)
      return
    }

    router.push('/')
    router.refresh()
  }

  async function handleReset() {
    setError(null)
    setInfo(null)
    if (!email) {
      setError('Escribe tu correo electrónico para restablecer la contraseña.')
      return
    }
    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })
    if (error) {
      setError('No se pudo enviar el correo de restablecimiento. Inténtalo de nuevo.')
      return
    }
    setInfo('Te hemos enviado un correo para restablecer la contraseña.')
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

         {info && (
           <div className="font-mono text-xs font-bold text-text-primary border border-border-heavy p-3 bg-bg-primary tracking-wide">
             {info}
           </div>
         )}

         <div>
           <label htmlFor="email" className="block text-[10px] font-mono font-bold text-text-secondary uppercase tracking-widest mb-1.5">
             Correo electrónico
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
             Contraseña
           </label>
           <div className="relative">
             <input
               id="password"
               type={showPassword ? 'text' : 'password'}
               required
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               className="w-full bg-bg-primary border border-border-light focus:border-border-heavy p-3 pr-24 font-mono text-sm text-text-primary outline-none tracking-widest transition-colors"
               placeholder="••••••••"
             />
             <button
               type="button"
               onClick={() => setShowPassword((v) => !v)}
               aria-pressed={showPassword}
               className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold uppercase tracking-widest text-text-secondary hover:text-text-primary cursor-pointer"
             >
               {showPassword ? 'Ocultar' : 'Mostrar'}
             </button>
           </div>
           <button
             type="button"
             onClick={handleReset}
             className="mt-2 font-mono text-[10px] uppercase tracking-widest text-text-secondary hover:text-text-primary border-b border-text-secondary cursor-pointer"
           >
             ¿Olvidaste la contraseña?
           </button>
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
           ¿Sin cuenta? <br />
           <a href="/register" className="text-text-primary font-bold border-b border-text-primary hover:border-transparent transition-colors mt-2 inline-block">
             Solicitar acceso
           </a>
         </p>
       </div>
    </div>
  )
}
