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
      setError('Credenciales incorrectas. Verifica tu email y contraseña.')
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
        <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>Inicia sesión en tu cuenta</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            className="rounded-lg p-3 text-sm"
            style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
            role="alert"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="block w-full rounded-lg px-3 py-2 text-sm transition-colors"
            style={{
              border: '1px solid #e5e5e5',
              backgroundColor: '#ffffff',
              color: '#1a1a1a',
              outline: 'none',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(30,64,175,0.1)' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e5e5'; e.currentTarget.style.boxShadow = 'none' }}
            placeholder="tu@email.com"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium mb-1" style={{ color: '#374151' }}>
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="block w-full rounded-lg px-3 py-2 text-sm transition-colors"
            style={{
              border: '1px solid #e5e5e5',
              backgroundColor: '#ffffff',
              color: '#1a1a1a',
              outline: 'none',
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#1E40AF'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(30,64,175,0.1)' }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#e5e5e5'; e.currentTarget.style.boxShadow = 'none' }}
            placeholder="••••••••"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#1E40AF' }}
          onMouseEnter={(e) => { if (!loading) e.currentTarget.style.backgroundColor = '#1e3a8a' }}
          onMouseLeave={(e) => { if (!loading) e.currentTarget.style.backgroundColor = '#1E40AF' }}
        >
          {loading ? 'Iniciando sesión...' : 'Iniciar sesión'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm" style={{ color: '#6b7280' }}>
        ¿No tienes cuenta?{' '}
        <a href="/register" className="font-medium" style={{ color: '#1E40AF' }}>
          Regístrate
        </a>
      </p>
    </div>
  )
}
