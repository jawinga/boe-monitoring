// Static sample world for the "Una norma, tus clientes" section.
// Clients mirror the dashboard demo cartera (src/lib/queries.ts mock clients), plus one
// autónomo without employees to show a same-sector miss. The normas are EXAMPLES, not real
// disposiciones: no BOE reference is shown. To use a real item, replace a norma's
// `title`/`scope` and add `boeId` (it is then linked to boe.es).

export const DEMO_STAMP = 'Semana del 14 de diciembre'

export interface DemoClient {
  id: string
  name: string
  /** One short mono line: what La Mesa knows about the client. */
  facts: string
}

export interface DemoVerdict {
  affected: boolean
  /** Why: shown under the client once the norma has been read. Keep it under ~40 characters. */
  reason: string
}

export interface DemoNorma {
  id: string
  title: string
  /** Who the norma is for, in plain words. */
  scope: string
  /** Real BOE id, only when the norma is a real disposición. */
  boeId?: string
  /** Shown in the result line, e.g. "con la nómina de enero". */
  plazo: string
  verdicts: Record<string, DemoVerdict>
}

export const CLIENTS: DemoClient[] = [
  { id: 'patio', name: 'Restaurante El Patio S.L.', facts: 'CNAE 5610 · Sevilla · 8 empl.' },
  { id: 'esquina', name: 'Bar La Esquina', facts: 'Autónomo · CNAE 5630 · Sevilla · 0 empl.' },
  { id: 'talleres', name: 'Talleres García S.L.', facts: 'CNAE 4520 · Madrid · 12 empl.' },
  { id: 'transportes', name: 'Transportes Norte S.L.', facts: 'CNAE 4941 · Bizkaia · 22 empl.' },
  { id: 'clinica', name: 'Clínica Dental Pérez', facts: 'CNAE 8623 · Valencia · 6 empl.' },
  { id: 'consultoria', name: 'Consultoría Técnica S.A.', facts: 'CNAE 7022 · Barcelona · 35 empl.' },
]

export const NORMAS: DemoNorma[] = [
  {
    id: 'convenio-hosteleria-sevilla',
    title: 'Revisión salarial del convenio de hostelería de la provincia de Sevilla',
    scope: 'Hostelería · Sevilla · empresas con plantilla',
    plazo: 'con la nómina de enero',
    verdicts: {
      patio: { affected: true, reason: 'Convenio de hostelería, en Sevilla' },
      esquina: { affected: false, reason: 'Mismo sector, pero sin empleados' },
      talleres: { affected: false, reason: 'Convenio del metal' },
      transportes: { affected: false, reason: 'Otro sector y otra provincia' },
      clinica: { affected: false, reason: 'Convenio de sanidad privada' },
      consultoria: { affected: false, reason: 'Convenio de oficinas' },
    },
  },
  {
    id: 'registro-jornada',
    title: 'Registro de jornada digital para empresas con trabajadores',
    scope: 'Toda España · cualquier empresa con plantilla',
    plazo: 'antes del 1 de marzo',
    verdicts: {
      patio: { affected: true, reason: 'Tiene 8 empleados' },
      esquina: { affected: false, reason: 'Sin empleados' },
      talleres: { affected: true, reason: 'Tiene 12 empleados' },
      transportes: { affected: true, reason: 'Tiene 22 empleados' },
      clinica: { affected: true, reason: 'Tiene 6 empleados' },
      consultoria: { affected: true, reason: 'Tiene 35 empleados' },
    },
  },
  {
    id: 'aceites-usados',
    title: 'Nuevas obligaciones de gestión de aceites usados para talleres y flotas',
    scope: 'Reparación de vehículos y transporte por carretera',
    plazo: 'antes del 30 de junio',
    verdicts: {
      patio: { affected: false, reason: 'No repara ni opera vehículos' },
      esquina: { affected: false, reason: 'No repara ni opera vehículos' },
      talleres: { affected: true, reason: 'Taller de vehículos (CNAE 4520)' },
      transportes: { affected: true, reason: 'Flota de camiones (CNAE 4941)' },
      clinica: { affected: false, reason: 'Otro sector' },
      consultoria: { affected: false, reason: 'Otro sector' },
    },
  },
]
