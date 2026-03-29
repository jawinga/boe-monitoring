import { redirect } from 'next/navigation'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { fetchClients } from '@/lib/queries'
import { getAuthUser } from '@/lib/auth'
import type { ClientProfile } from '@/lib/queries'

// ─── Entity type label ────────────────────────────────────────────────────────

const ENTITY_LABELS: Record<string, string> = {
  SL:        'S.L.',
  SA:        'S.A.',
  autonomo:  'Autónomo',
  asociacion:'Asociación',
  fundacion: 'Fundación',
  cooperativa:'Cooperativa',
}

function entityLabel(type: string | null): string {
  if (!type) return '—'
  return ENTITY_LABELS[type] ?? type
}

// ─── Tax regime label ─────────────────────────────────────────────────────────

const REGIME_LABELS: Record<string, string> = {
  general:       'General',
  simplificado:  'Simplificado',
  modulos:       'Módulos',
}

function regimeLabel(regime: string | null): string {
  if (!regime) return '—'
  return REGIME_LABELS[regime] ?? regime
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

function ClientAvatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <div
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white select-none"
      style={{ backgroundColor: '#dbeafe', color: '#1E40AF' }}
      aria-hidden="true"
    >
      {initials}
    </div>
  )
}

// ─── Client card ──────────────────────────────────────────────────────────────

function ClientCard({ client }: { client: ClientProfile }) {
  return (
    <div
      className="rounded-xl p-5 transition-shadow duration-200 hover:shadow-md cursor-default"
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #e5e5e5',
        boxShadow: '0 1px 3px 0 rgba(0,0,0,0.06)',
      }}
    >
      {/* Header */}
      <div className="mb-3 flex items-start gap-3">
        <ClientAvatar name={client.name} />
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate" style={{ color: '#1a1a1a' }}>
            {client.name}
          </p>
          <p className="font-mono text-xs" style={{ color: '#9ca3af' }}>{client.cif}</p>
        </div>
        {client.entityType && (
          <span
            className="ml-auto flex-shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ backgroundColor: '#f5f5f4', color: '#6b7280' }}
          >
            {entityLabel(client.entityType)}
          </span>
        )}
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        {client.provincia && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Provincia</p>
            <p style={{ color: '#374151' }}>{client.provincia}</p>
          </div>
        )}
        {client.comunidad && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>CCAA</p>
            <p style={{ color: '#374151' }}>{client.comunidad}</p>
          </div>
        )}
        {client.taxRegime && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Régimen fiscal</p>
            <p style={{ color: '#374151' }}>{regimeLabel(client.taxRegime)}</p>
          </div>
        )}
        {client.numEmployees > 0 && (
          <div>
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Empleados</p>
            <p style={{ color: '#374151' }}>{client.numEmployees}</p>
          </div>
        )}
        {client.convenioColectivo && (
          <div className="col-span-2">
            <p className="font-medium uppercase tracking-wide" style={{ color: '#9ca3af', fontSize: '10px' }}>Convenio colectivo</p>
            <p className="truncate" style={{ color: '#374151' }}>{client.convenioColectivo}</p>
          </div>
        )}
      </div>

      {/* CNAE codes */}
      {client.cnaeCodes.length > 0 && (
        <div
          className="mt-3 flex flex-wrap gap-1 pt-3"
          style={{ borderTop: '1px solid #f5f5f4' }}
        >
          {client.cnaeCodes.slice(0, 6).map((code) => (
            <span
              key={code}
              className="rounded px-1.5 py-0.5 font-mono text-[10px]"
              style={{ backgroundColor: '#dbeafe', color: '#1e40af' }}
            >
              {code}
            </span>
          ))}
          {client.cnaeCodes.length > 6 && (
            <span className="text-[10px]" style={{ color: '#9ca3af' }}>
              +{client.cnaeCodes.length - 6} más
            </span>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyClients() {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl py-20 text-center"
      style={{ backgroundColor: '#ffffff', border: '1px solid #e5e5e5' }}
    >
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl"
        style={{ backgroundColor: '#dbeafe' }}
        aria-hidden="true"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#1E40AF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      <h3 className="text-base font-semibold" style={{ color: '#1a1a1a' }}>Sin clientes aún</h3>
      <p className="mt-1.5 max-w-xs text-sm" style={{ color: '#6b7280', lineHeight: 1.6 }}>
        Añade clientes a tu cartera para comenzar a recibir alertas normativas personalizadas.
      </p>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function ClientsPage() {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  const clients = await fetchClients(user.gestoriaId)

  // Group by entity type for summary
  const typeCount: Record<string, number> = {}
  for (const c of clients) {
    const t = c.entityType ?? 'otros'
    typeCount[t] = (typeCount[t] ?? 0) + 1
  }

  const totalEmployees = clients.reduce((sum, c) => sum + c.numEmployees, 0)

  return (
    <main className="min-h-screen" style={{ backgroundColor: '#fafafa' }}>
      <Navbar user={{ email: user.email, fullName: user.fullName, role: user.role }} />

      <div className="mx-auto max-w-[1100px] px-6 py-8">
        {/* Header */}
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: '#1a1a1a', lineHeight: 1.2 }}>
              Cartera de clientes
            </h1>
            <p className="mt-1.5 text-sm" style={{ color: '#6b7280' }}>
              {clients.length} {clients.length === 1 ? 'cliente' : 'clientes'}
              {totalEmployees > 0 && ` · ${totalEmployees.toLocaleString('es-ES')} empleados en cartera`}
            </p>
          </div>
          <button
            className="flex-shrink-0 rounded-lg bg-[#1E40AF] hover:bg-[#1e3a8a] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer"
            aria-label="Añadir nuevo cliente"
          >
            + Nuevo cliente
          </button>
        </header>

        {/* Summary pills */}
        {clients.length > 0 && (
          <div className="mb-8 flex flex-wrap gap-3">
            {Object.entries(typeCount).map(([type, count]) => (
              <div
                key={type}
                className="flex items-center gap-2 rounded-full px-4 py-1.5"
                style={{ backgroundColor: '#dbeafe' }}
              >
                <span className="text-base font-bold" style={{ color: '#1e40af', lineHeight: 1 }}>{count}</span>
                <span className="text-sm font-medium" style={{ color: '#1e40af' }}>{entityLabel(type)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Client grid */}
        {clients.length === 0 ? (
          <EmptyClients />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {clients.map((client) => (
              <ClientCard key={client.id} client={client} />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </main>
  )
}
