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

  const passwordRules = [
    { test: (p: string) => p.length >= 8, label: 'Mínimo 8 caracteres' },
    { test: (p: string) => /[A-Z]/.test(p), label: 'Una letra mayúscula' },
    { test: (p: string) => /[0-9]/.test(p), label: 'Un número' },
  ]

  const passwordValid = passwordRules.every((r) => r.test(password))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!gestoriaId) {
      setError('Selecciona una gestoría.')
      setLoading(false)
      return
    }

    if (!passwordValid) {
      setError('La contraseña no cumple los requisitos.')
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
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
          style={{ backgroundColor: '#1E40AF' }}
          aria-hidden="true"
        >
          <svg width="24" height="24" viewBox="0 0 18 18" fill="none">
            <circle cx="9" cy="9" r="7" stroke="white" strokeWidth="2" />
            <circle cx="9" cy="9" r="3.5" fill="white" fillOpacity="0.85" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
          <span>Ope</span>
          <span style={{ color: '#1E40AF' }}>flux</span>
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>Crea tu cuenta</p>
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
            className="mt-1 block w-full rounded-lg px-3 py-2 text-sm transition-colors"
            style={{ border: '1px solid #e5e5e5', backgroundColor: '#ffffff', color: '#1a1a1a', outline: 'none' }}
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
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm transition-colors" style={{ border: '1px solid #e5e5e5', backgroundColor: '#ffffff', color: '#1a1a1a', outline: 'none' }}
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
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm transition-colors" style={{ border: '1px solid #e5e5e5', backgroundColor: '#ffffff', color: '#1a1a1a', outline: 'none' }}
            placeholder="••••••••"
          />
          {password.length > 0 && (
            <ul className="mt-2 space-y-1">
              {passwordRules.map((rule) => (
                <li
                  key={rule.label}
                  className={`text-xs ${rule.test(password) ? 'text-green-600' : 'text-slate-400'}`}
                >
                  {rule.test(password) ? '\u2713' : '\u2022'} {rule.label}
                </li>
              ))}
            </ul>
          )}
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
            className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm transition-colors" style={{ border: '1px solid #e5e5e5', backgroundColor: '#ffffff', color: '#1a1a1a', outline: 'none' }}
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
          className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" style={{ backgroundColor: '#1E40AF' }}
        >
          {loading ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        ¿Ya tienes cuenta?{' '}
        <a href="/login" className="font-medium" style={{ color: '#1E40AF' }}>
          Inicia sesión
        </a>
      </p>
    </div>
  )
}
