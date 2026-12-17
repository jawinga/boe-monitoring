'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, Card, Input } from '@/components/ui'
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

    router.push('/resumen')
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
    <div className="w-full max-w-md">
      <Card raised className="w-full">
        <div className="mb-6">
          <p className="mb-2 font-mono text-xs tracking-wider text-muted">Acceso</p>
          <h1 className="m-0 font-serif text-4xl font-medium leading-tight text-ink">La Mesa</h1>
          <p className="mt-2 text-ink-2">Entra en La Mesa para ver qué cambia en el BOE y a qué clientes afecta.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div aria-live="polite" className="empty:hidden">
            {error && (
              <p role="alert" className="m-0 rounded-md border border-accent bg-accent-wash p-3 text-sm font-medium text-accent">
                <span aria-hidden="true">✖ </span>
                {error}
              </p>
            )}
            {info && (
              <p role="status" className="m-0 rounded-md border border-success bg-success-wash p-3 text-sm font-medium text-success">
                <span aria-hidden="true">✔ </span>
                {info}
              </p>
            )}
          </div>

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
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword}>
                {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleReset}>
                ¿Olvidaste la contraseña?
              </Button>
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" block loading={loading}>
            {loading ? 'Verificando…' : 'Iniciar sesión'}
          </Button>
        </form>

        <p className="mb-0 mt-6 border-t border-rule pt-5 text-center text-sm text-ink-2">
          ¿Sin cuenta?{' '}
          <Link href="/register" className="font-medium text-ink underline underline-offset-4">
            Solicitar acceso
          </Link>
        </p>
      </Card>
    </div>
  )
}
