'use client'

import { useState } from 'react'
import {
  Badge, Button, Card, ChecklistRow, ChecklistRows, Checkbox, Chip, Dialog, EmptyState, Input, Kbd,
  LinkButton, PageHeader, Radio, SegmentedControl, Select, Skeleton, Stamp, Stat, StatusPill, Tabs,
  Textarea, ToastProvider, useToast, type Tone,
} from '@/components/ui'

const SWATCHES: Array<{ name: string; token: string; note: string; ink?: boolean }> = [
  { name: 'bg', token: '--ds-bg', note: 'Papel de la página' },
  { name: 'bg-sunken', token: '--ds-bg-sunken', note: 'Pozos, skeletons' },
  { name: 'surface', token: '--ds-surface', note: 'Tarjetas, inputs' },
  { name: 'ink', token: '--ds-ink', note: 'Texto principal', ink: true },
  { name: 'ink-2', token: '--ds-ink-2', note: 'Texto secundario', ink: true },
  { name: 'muted', token: '--ds-muted', note: 'Etiquetas (no sobre sunken)', ink: true },
  { name: 'rule', token: '--ds-rule', note: 'Filetes' },
  { name: 'rule-strong', token: '--ds-rule-strong', note: 'Marcos discontinuos' },
  { name: 'control', token: '--ds-control-border', note: 'Borde de controles' },
  { name: 'accent (sello)', token: '--ds-accent', note: 'Plazos y urgencia', ink: true },
  { name: 'accent-wash', token: '--ds-accent-wash', note: 'Fondo de sello' },
  { name: 'success', token: '--ds-success', note: 'Hecho / cumple', ink: true },
  { name: 'success-wash', token: '--ds-success-wash', note: '' },
  { name: 'warning', token: '--ds-warning', note: 'Por verificar', ink: true },
  { name: 'warning-wash', token: '--ds-warning-wash', note: '' },
  { name: 'info', token: '--ds-info', note: 'Información', ink: true },
  { name: 'info-wash', token: '--ds-info-wash', note: '' },
]

const TONES: Tone[] = ['neutral', 'accent', 'success', 'warning', 'info']

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mb-12">
      <h2 id={`${id}-h`} className="mb-4 border-b border-rule pb-2 font-serif text-2xl font-medium text-ink">{title}</h2>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <p className="mb-2 font-mono text-xs uppercase tracking-wider text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

function Demo() {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('uno')
  const [seg, setSeg] = useState('abiertas')
  const [pressed, setPressed] = useState(true)
  const [loading, setLoading] = useState(false)

  return (
    <div className="min-h-screen bg-bg pb-24 text-ink">
      <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6">
        <PageHeader
          kicker="La Mesa · Sistema de diseño"
          title="La Mesa"
          description="Papel cálido, serif en los títulos, un único rojo (el sello) para plazos y urgencia. Esta página solo existe fuera de producción."
          actions={<LinkButton href="/resumen" variant="secondary">Volver a la app</LinkButton>}
        />

        <Section id="color" title="Color">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {SWATCHES.map((s) => (
              <div key={s.token} className="overflow-hidden rounded-md border border-rule bg-surface">
                <div className="h-14 border-b border-rule" style={{ background: `var(${s.token})` }} />
                <div className="p-2">
                  <p className="text-sm font-semibold text-ink">{s.name}</p>
                  <p className="font-mono text-xs text-muted">{s.token}</p>
                  {s.note && <p className="text-xs text-ink-2">{s.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="type" title="Tipografía, espacio y radios">
          <div className="grid gap-6 md:grid-cols-2">
            <Card title="Escala tipográfica" kicker="Fraunces · Inter · JetBrains Mono">
              <p className="font-serif" style={{ fontSize: 'var(--ds-text-3xl)', lineHeight: 1.1 }}>Título 36 serif</p>
              <p className="mt-2 font-serif" style={{ fontSize: 'var(--ds-text-2xl)' }}>Sección 28 serif</p>
              <p className="mt-2 font-serif" style={{ fontSize: 'var(--ds-text-xl)' }}>Tarjeta 22 serif</p>
              <p className="mt-2" style={{ fontSize: 'var(--ds-text-base)' }}>Cuerpo 15 Inter. Texto corrido en español claro, sin promesas.</p>
              <p className="mt-2 text-ink-2" style={{ fontSize: 'var(--ds-text-sm)' }}>Secundario 13 Inter</p>
              <p className="mt-2 font-mono text-muted" style={{ fontSize: 'var(--ds-text-xs)' }}>MONO 12 · A11223344 · 19 mar 2026</p>
            </Card>
            <Card title="Radios y sombras" kicker="Suaves, sin sombras de bloque">
              <div className="flex flex-wrap gap-4">
                {[['sm 6', '--ds-radius-sm'], ['md 10', '--ds-radius-md'], ['lg 14', '--ds-radius-lg'], ['pill', '--ds-radius-pill']].map(([n, t]) => (
                  <div key={t} className="grid h-16 w-20 place-items-center font-mono text-xs" style={{ borderRadius: `var(${t})`, background: 'var(--ds-bg-sunken)', border: '1px solid var(--ds-rule-strong)', color: 'var(--ds-ink-2)' }}>{n}</div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-4">
                {[['sm', '--ds-shadow-sm'], ['md', '--ds-shadow-md'], ['lg', '--ds-shadow-lg']].map(([n, t]) => (
                  <div key={t} className="grid h-16 w-24 place-items-center font-mono text-xs" style={{ boxShadow: `var(${t})`, borderRadius: 'var(--ds-radius-lg)', background: 'var(--ds-surface)', border: '1px solid var(--ds-rule)', color: 'var(--ds-ink-2)' }}>shadow {n}</div>
                ))}
              </div>
              <div className="mt-5 flex items-end gap-1" aria-label="Escala de espacio 4/8">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <div key={n} style={{ width: `var(--ds-space-${n})`, height: `var(--ds-space-${n})`, background: 'var(--ds-bg-sunken)', border: '1px solid var(--ds-rule-strong)', borderRadius: 2 }} title={`space-${n}`} />
                ))}
              </div>
            </Card>
          </div>
        </Section>

        <Section id="buttons" title="Botones">
          <Row label="Variantes">
            <Button variant="primary">Aprobar</Button>
            <Button variant="secondary">Secundario</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Descartar</Button>
          </Row>
          <Row label="Tamaños">
            <Button size="sm">Pequeño</Button>
            <Button>Normal</Button>
            <Button size="lg">Grande</Button>
          </Row>
          <Row label="Estados">
            <Button disabled>Deshabilitado</Button>
            <Button
              variant="primary"
              loading={loading}
              onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500) }}
            >
              {loading ? 'Guardando…' : 'Guardar'}
            </Button>
            <LinkButton href="/design" variant="secondary">Enlace como botón</LinkButton>
            <LinkButton href="https://www.boe.es" external variant="ghost">BOE</LinkButton>
          </Row>
        </Section>

        <Section id="badges" title="Badges, chips y estados">
          <Row label="Badge por tono (siempre con texto)">
            {TONES.map((t) => <Badge key={t} tone={t}>{t}</Badge>)}
            <Badge tone="accent" mono>Vence en 3 días</Badge>
          </Row>
          <Row label="Chip interactivo">
            <Chip pressed={pressed} onClick={() => setPressed((p) => !p)}>Filtro activo</Chip>
            <Chip>Sugerencia</Chip>
          </Row>
          <Row label="StatusPill">
            <StatusPill status="pendiente" />
            <StatusPill status="en_curso" />
            <StatusPill status="completada" />
            <StatusPill status="descartada" />
          </Row>
          <Row label="Stamp (sello)">
            <Stamp>Aprobado</Stamp>
            <Stamp tone="success">Presentado</Stamp>
            <Stamp tone="neutral" flat>No aplica</Stamp>
          </Row>
        </Section>

        <Section id="forms" title="Formularios">
          <div className="grid gap-5 md:grid-cols-2">
            <Input label="Nombre del cliente" hint="Como figura en el CIF." placeholder="Consultoría Técnica S.A." />
            <Input label="CIF" error="El CIF debe tener 9 caracteres." defaultValue="A1122" />
            <Select label="Estado" defaultValue="pendiente">
              <option value="pendiente">Pendiente</option>
              <option value="en_curso">En curso</option>
            </Select>
            <Input label="Teléfono" optional placeholder="600 000 000" />
            <Textarea wrapperClassName="md:col-span-2" label="Notas" hint="Solo las ve tu equipo." />
            <fieldset className="md:col-span-2">
              <legend className="mb-1 text-sm font-semibold">Avisos</legend>
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                <Checkbox label="Correo diario" defaultChecked />
                <Checkbox label="Solo urgentes" />
                <Checkbox label="Deshabilitado" disabled />
                <Radio name="r" label="Mañana" defaultChecked />
                <Radio name="r" label="Tarde" />
              </div>
            </fieldset>
          </div>
        </Section>

        <Section id="nav" title="Pestañas y selector">
          <Row label="Tabs">
            <Tabs
              label="Vista de demostración"
              value={tab}
              onChange={setTab}
              items={[{ value: 'uno', label: 'Normativa' }, { value: 'dos', label: 'Ayudas' }, { value: 'tres', label: 'Clientes' }]}
            />
          </Row>
          <Row label="SegmentedControl">
            <SegmentedControl
              label="Filtro de estado"
              value={seg}
              onChange={setSeg}
              options={[{ value: 'abiertas', label: 'Abiertas' }, { value: 'todas', label: 'Todas' }]}
            />
            <span className="text-sm text-ink-2">Atajo: <Kbd>/</Kbd> abrir búsqueda · <Kbd>Esc</Kbd> cerrar</span>
          </Row>
        </Section>

        <Section id="cards" title="Tarjetas, cifras y cabeceras">
          <div className="grid gap-5 md:grid-cols-3">
            <Card kicker="Esta semana" title="Resumen">
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(7.5rem, 1fr))' }}>
                <Stat value="12" label="Cartas listas" />
                <Stat value="3" label="Vencen pronto" tone="accent" />
                <Stat value="28" label="Hechas" tone="success" hint="este mes" />
              </div>
            </Card>
            <Card kicker="Plazo" title="Urgente" tone="accent" headerAside={<Badge tone="accent" mono>2 días</Badge>} footer={<span className="text-sm text-ink-2">Pie de tarjeta sobre papel.</span>}>
              <p className="text-sm text-ink-2">El borde rojo solo se usa para urgencia de plazo.</p>
            </Card>
            <Card title="Cargando" kicker="Skeleton">
              <Skeleton width="60%" height={18} className="mb-3" />
              <Skeleton className="mb-2" />
              <Skeleton width="85%" />
            </Card>
          </div>
        </Section>

        <Section id="checklist" title="ChecklistRow">
          <Card title="Requisitos" kicker="1 cumple · 1 no cumple · 1 por verificar" flush>
            <div className="px-5 pb-2">
              <ChecklistRows label="Requisitos de ejemplo">
                <ChecklistRow state="cumple" label="Empresa con sede en Cataluña" source="BDNS" clientValue="Barcelona (Cataluña)" />
                <ChecklistRow state="no_cumple" label="Menos de 50 empleados" source="Bases" clientValue="120" quote="Podrán ser beneficiarias las empresas con menos de 50 personas trabajadoras." />
                <ChecklistRow state="desconocido" label="Al corriente de pagos con la Seguridad Social" source="Bases" action={<LinkButton size="sm" href="/design">Añadir dato del cliente</LinkButton>} />
              </ChecklistRows>
            </div>
          </Card>
        </Section>

        <Section id="feedback" title="Diálogo, toast y estado vacío">
          <Row label="Interactivos">
            <Button onClick={() => setOpen(true)} variant="secondary">Abrir diálogo</Button>
            <Button variant="secondary" onClick={() => toast({ title: 'Correo copiado', text: 'Pégalo en tu cliente de correo.', tone: 'success' })}>Toast éxito</Button>
            <Button variant="secondary" onClick={() => toast({ title: 'Plazo en 2 días', tone: 'accent' })}>Toast urgente</Button>
          </Row>
          <EmptyState title="Nada pendiente" action={<Button variant="secondary">Ver historial</Button>}>
            Cuando llegue una norma que afecte a tus clientes, aparecerá aquí.
          </EmptyState>
        </Section>
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Descartar ayuda"
        description="Indica el motivo para que no vuelva a aparecer."
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button variant="primary" onClick={() => setOpen(false)}>Descartar</Button></>}
      >
        <Textarea label="Motivo" data-autofocus />
      </Dialog>
    </div>
  )
}

export default function DesignPreview() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  )
}
