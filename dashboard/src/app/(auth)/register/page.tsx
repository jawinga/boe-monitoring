'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, Card, Input, Select } from '@/components/ui'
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
    { test: (p: string) => p.length >= 8, label: 'Al menos 8 caracteres' },
    { test: (p: string) => /[A-Z]/.test(p), label: 'Una letra mayúscula' },
    { test: (p: string) => /[0-9]/.test(p), label: 'Un número' },
  ]

  const passwordValid = passwordRules.every((r) => r.test(password))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    if (!gestoriaId) {
      setError('Selecciona tu gestoría.')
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
      setError('No se pudo crear la cuenta. Inténtalo de nuevo.')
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

    router.push('/resumen')
    router.refresh()
  }

  return (
    <div className="w-full max-w-md">
      <Card raised className="w-full">
        <div className="mb-6">
          <p className="mb-2 font-mono text-xs tracking-wider text-muted">Alta nueva</p>
          <h1 className="m-0 font-serif text-4xl font-medium leading-tight text-ink">Crea tu acceso</h1>
          <p className="mt-2 text-ink-2">La Mesa · Monitor normativo para tu gestoría.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div aria-live="polite" className="empty:hidden">
            {error && (
              <p role="alert" className="m-0 rounded-md border border-accent bg-accent-wash p-3 text-sm font-medium text-accent">
                <span aria-hidden="true">✖ </span>
                {error}
              </p>
            )}
          </div>

          <Input
            label="Nombre completo"
            id="fullName"
            type="text"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ignacio Montes"
          />

          <Input
            label="Correo electrónico"
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nombre@gestoria.es"
          />

          <div>
            <Input
              label="Contraseña"
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {password.length > 0 && (
              <ul className="m-0 mt-2 list-none space-y-1 rounded-md bg-bg-sunken p-3 text-sm" aria-label="Requisitos de la contraseña">
                {passwordRules.map((rule) => {
                  const ok = rule.test(password)
                  return (
                    <li key={rule.label} className={ok ? 'font-medium text-success' : 'text-ink-2'}>
                      <span aria-hidden="true">{ok ? '✔' : '○'} </span>
                      {rule.label}
                      <span className="sr-only">{ok ? ' (cumple)' : ' (pendiente)'}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <Select
            label="Gestoría"
            id="gestoria"
            required
            value={gestoriaId}
            onChange={(e) => setGestoriaId(e.target.value)}
          >
            <option value="">Selecciona tu gestoría</option>
            {gestorias.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>

          <Button type="submit" variant="primary" size="lg" block loading={loading}>
            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
          </Button>
        </form>

        <p className="mb-0 mt-6 border-t border-rule pt-5 text-center text-sm text-ink-2">
          ¿Ya tienes cuenta?{' '}
          <Link href="/login" className="font-medium text-ink underline underline-offset-4">
            Iniciar sesión
          </Link>
        </p>
      </Card>
    </div>
  )
}
