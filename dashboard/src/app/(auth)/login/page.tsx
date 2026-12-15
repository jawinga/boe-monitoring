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
    <div className="w-full max-w-sm border border-line bg-bg-elevated shadow-warm p-8 relative">
       {/* Decorative Lines */}
       <div className="absolute top-0 left-0 w-full h-[6px] bg-text-primary"></div>
       
       {/* Logo section */}
       <div className="mb-10 text-left border-b border-line pb-6">
         <div className="font-sans text-xs font-bold text-text-secondary mb-2 ">
           Acceso Restringido
         </div>
         <h1 className="font-display text-4xl font-bold text-text-primary">
            OPE<span className="font-italic opacity-70">FLUX</span>
         </h1>
       </div>

       <form onSubmit={handleSubmit} className="space-y-6">
         {error && (
           <div className="font-sans text-xs font-bold text-accent-danger border border-accent-danger p-3 bg-accent-danger-bg ">
             [!] {error}
           </div>
         )}

         {info && (
           <div className="font-sans text-xs font-bold text-text-primary border border-line p-3 bg-bg-primary ">
             {info}
           </div>
         )}

         <div>
           <label htmlFor="email" className="block text-xs font-sans font-bold text-text-secondary mb-1.5">
             Correo electrónico
           </label>
           <input
             id="email"
             type="email"
             required
             value={email}
             onChange={(e) => setEmail(e.target.value)}
             className="w-full bg-bg-primary border border-border-light focus:border-line p-3 font-sans text-sm text-text-primary outline-none transition-colors"
             placeholder="operador@firma.es"
           />
         </div>

         <div>
           <label htmlFor="password" className="block text-xs font-sans font-bold text-text-secondary mb-1.5">
             Contraseña
           </label>
           <div className="relative">
             <input
               id="password"
               type={showPassword ? 'text' : 'password'}
               required
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               className="w-full bg-bg-primary border border-border-light focus:border-line p-3 pr-24 font-sans text-sm text-text-primary outline-none transition-colors"
               placeholder="••••••••"
             />
             <button
               type="button"
               onClick={() => setShowPassword((v) => !v)}
               aria-pressed={showPassword}
               className="absolute right-3 top-1/2 -translate-y-1/2 font-sans text-xs font-bold text-text-secondary hover:text-text-primary cursor-pointer"
             >
               {showPassword ? 'Ocultar' : 'Mostrar'}
             </button>
           </div>
           <button
             type="button"
             onClick={handleReset}
             className="mt-2 font-sans text-xs text-text-secondary hover:text-text-primary border-b border-text-secondary cursor-pointer"
           >
             ¿Olvidaste la contraseña?
           </button>
         </div>

         <button
           type="submit"
           disabled={loading}
           className="w-full bg-terracotta text-white font-sans text-sm font-bold py-3 border border-terracotta hover:bg-terracotta-deep hover:text-white transition-colors cursor-pointer mt-4"
         >
           {loading ? 'VERIFICANDO...' : 'INICIAR SESIÓN'}
         </button>
       </form>

       <div className="mt-8 pt-6 border-t border-dashed border-border-light text-center">
         <p className="font-sans text-xs text-text-secondary ">
           ¿Sin cuenta? <br />
           <a href="/register" className="text-text-primary font-bold border-b border-terracotta hover:border-transparent transition-colors mt-2 inline-block">
             Solicitar acceso
           </a>
         </p>
       </div>
    </div>
  )
}
