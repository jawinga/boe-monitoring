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
        // Gestorias will show empty — user can still enter manually
      }
    }
    loadGestorias()
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!gestoriaId) {
      setError('Selecciona una gestoría.')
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
      setError('Error al crear la cuenta. Inténtalo de nuevo.')
      setLoading(false)
      return
    }

    // Create the public.users row linking auth user to gestoría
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
    <div className="w-full max-w-sm">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#4a35c4]">
          <svg width="24" height="24" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <circle cx="9" cy="9" r="7" stroke="white" strokeWidth="2" />
            <circle cx="9" cy="9" r="3.5" fill="#fbbf24" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          <span>Ope</span>
          <span className="text-[#4a35c4]">flux</span>
        </h1>
        <p className="mt-1 text-sm text-slate-500">Crea tu cuenta</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        <div>
          <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
            Nombre completo
          </label>
          <input
            id="fullName"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-[#4a35c4] focus:outline-none focus:ring-1 focus:ring-[#4a35c4]"
            placeholder="Juan García"
          />
        </div>

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-[#4a35c4] focus:outline-none focus:ring-1 focus:ring-[#4a35c4]"
            placeholder="tu@email.com"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-700">
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-[#4a35c4] focus:outline-none focus:ring-1 focus:ring-[#4a35c4]"
            placeholder="••••••••"
          />
        </div>

        <div>
          <label htmlFor="gestoria" className="block text-sm font-medium text-slate-700">
            Gestoría
          </label>
          <select
            id="gestoria"
            required
            value={gestoriaId}
            onChange={(e) => setGestoriaId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-[#4a35c4] focus:outline-none focus:ring-1 focus:ring-[#4a35c4]"
          >
            <option value="">Selecciona tu gestoría</option>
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
          className="w-full rounded-md bg-[#4a35c4] px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#3d2ba3] focus:outline-none focus:ring-2 focus:ring-[#4a35c4] focus:ring-offset-2 disabled:opacity-50"
        >
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        ¿Ya tienes cuenta?{' '}
        <a href="/login" className="font-medium text-[#4a35c4] hover:underline">
          Inicia sesión
        </a>
      </p>
    </div>
  )
}
