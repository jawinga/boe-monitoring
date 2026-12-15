function daysFromNow(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

export type Priority = 'alta' | 'media' | 'baja' | 'informativa'

export interface RegulatoryItem {
  id: string
  boeRef: string
  section: string
  sectionLabel: string
  department: string
  title: string
  aiSummary: string
  publicationDate: string
  effectiveDate: string | null
  deadline: string | null
  priority: Priority
  affectedSectors: string[]
}

export interface ClientMatch {
  id: string
  clientName: string
  clientCIF: string
  regulatoryItemId: string
  regulatoryTitle: string
  requiredAction: string
  deadline: string | null
  priority: Priority
  assignedTo: string
  status: 'pendiente' | 'en_curso' | 'completada' | 'descartada'
  /** Why this regulation affects this client (plain Spanish). */
  impactSummary?: string
  /** Consequence of not complying. */
  riskSummary?: string
  /** Official BOE identifier, e.g. BOE-A-2026-3421. */
  boeRef?: string
}

export interface DashboardStats {
  boeItemsToday: number
  activeMatches: number
  pendingActions: number
  dueThisWeek: number
  overdueCount: number
}

export const REGULATORY_ITEMS: RegulatoryItem[] = [
  {
    id: '1',
    boeRef: 'BOE-A-2026-3421',
    section: 'I',
    sectionLabel: 'Disposiciones generales',
    department: 'Ministerio de Hacienda',
    title: 'Real Decreto-ley de modificación del IRPF para autónomos en estimación directa simplificada',
    aiSummary: 'Modifica los tramos de IRPF aplicables a autónomos en estimación directa simplificada. Afecta a retenciones y pagos fraccionados desde el 1 de abril.',
    publicationDate: daysFromNow(-1),
    effectiveDate: daysFromNow(3),
    deadline: daysFromNow(40),
    priority: 'alta',
    affectedSectors: ['6200', '6900', '8621'],
  },
  {
    id: '2',
    boeRef: 'BOE-A-2026-3418',
    section: 'I',
    sectionLabel: 'Disposiciones generales',
    department: 'Ministerio de Trabajo',
    title: 'Resolución por la que se registra el convenio colectivo del sector de la hostelería de Cataluña para 2026-2028',
    aiSummary: 'Nuevo convenio colectivo de hostelería en Cataluña. Actualiza tablas salariales y condiciones laborales para el periodo 2026-2028.',
    publicationDate: daysFromNow(-1),
    effectiveDate: daysFromNow(-30),
    deadline: daysFromNow(9),
    priority: 'media',
    affectedSectors: ['5510', '5610'],
  },
  {
    id: '3',
    boeRef: 'BOE-A-2026-3415',
    section: 'I',
    sectionLabel: 'Disposiciones generales',
    department: 'Jefatura del Estado',
    title: 'Ley 7/2026 de reforma de la Ley General Tributaria: nuevas obligaciones de facturación electrónica para empresas y autónomos',
    aiSummary: 'Obligación de facturación electrónica para todas las empresas y autónomos a partir del 1 de julio. Requiere adaptación de sistemas de facturación.',
    publicationDate: daysFromNow(-1),
    effectiveDate: daysFromNow(60),
    deadline: daysFromNow(60),
    priority: 'alta',
    affectedSectors: [],
  },
  {
    id: '4',
    boeRef: 'BOE-B-2026-3409',
    section: 'II',
    sectionLabel: 'Autoridades y personal',
    department: 'Ministerio de Industria',
    title: 'Extracto de la convocatoria de ayudas para la digitalización de pymes del sector manufacturero (programa DIGITEX 2026)',
    aiSummary: 'Convocatoria de ayudas para digitalización de pymes industriales. Plazo de solicitud hasta el 31 de mayo de 2026.',
    publicationDate: daysFromNow(-1),
    effectiveDate: null,
    deadline: daysFromNow(35),
    priority: 'baja',
    affectedSectors: ['2800', '2900', '3100'],
  },
  {
    id: '5',
    boeRef: 'BOE-C-2026-3402',
    section: 'III',
    sectionLabel: 'Otras disposiciones',
    department: 'Agencia Tributaria',
    title: 'Instrucción sobre la presentación telemática del modelo 303 (IVA trimestral) para el primer trimestre de 2026',
    aiSummary: 'Instrucciones actualizadas para la presentación del modelo 303 de IVA trimestral. Plazo límite el 20 de abril.',
    publicationDate: daysFromNow(-1),
    effectiveDate: daysFromNow(-1),
    deadline: daysFromNow(14),
    priority: 'media',
    affectedSectors: [],
  },
  {
    id: '6',
    boeRef: 'BOE-C-2026-3398',
    section: 'III',
    sectionLabel: 'Otras disposiciones',
    department: 'Seguridad Social',
    title: 'Circular sobre bases y tipos de cotización en contratos a tiempo parcial a partir del 1 de abril de 2026',
    aiSummary: 'Nuevos tipos de cotización para contratos a tiempo parcial desde abril. Requiere recalcular bases de cotización de empleados afectados.',
    publicationDate: daysFromNow(-1),
    effectiveDate: daysFromNow(3),
    deadline: daysFromNow(-2),
    priority: 'alta',
    affectedSectors: [],
  },
]

export const CLIENT_MATCHES: ClientMatch[] = [
  {
    id: 'm1',
    clientName: 'Talleres García S.L.',
    clientCIF: 'B12345678',
    regulatoryItemId: '3',
    regulatoryTitle: 'Ley facturación electrónica',
    requiredAction: 'Adaptar sistema de facturación para cumplir con la obligación de emisión electrónica antes del 1 de julio',
    deadline: daysFromNow(60),
    priority: 'alta',
    assignedTo: 'María López',
    status: 'pendiente',
    impactSummary: 'Desde el 1 de julio todas las empresas deben emitir facturas electrónicas. El programa de facturación de Talleres García no genera el formato exigido.',
    riskSummary: 'Sanciones por facturas no conformes y riesgo de que sus clientes no puedan deducir el IVA.',
    boeRef: 'BOE-A-2026-3415',
  },
  {
    id: 'm2',
    clientName: 'Restaurante El Patio S.L.',
    clientCIF: 'B87654321',
    regulatoryItemId: '2',
    regulatoryTitle: 'Convenio hostelería Cataluña',
    requiredAction: 'Revisar y actualizar tablas salariales de los empleados según el nuevo convenio colectivo de hostelería',
    deadline: daysFromNow(3),
    priority: 'media',
    assignedTo: 'Carlos Ruiz',
    status: 'en_curso',
    impactSummary: 'El cliente tiene empleados en Cataluña con el convenio de hostelería, cuyas tablas salariales cambian desde enero de este año.',
    riskSummary: 'Reclamaciones salariales con efecto retroactivo y posible sanción laboral.',
    boeRef: 'BOE-A-2026-3418',
  },
  {
    id: 'm3',
    clientName: 'Consultoría Técnica S.A.',
    clientCIF: 'A11223344',
    regulatoryItemId: '1',
    regulatoryTitle: 'RDL IRPF autónomos',
    requiredAction: 'Actualizar retenciones de IRPF en nóminas de socios trabajadores y recalcular pagos fraccionados del trimestre',
    deadline: daysFromNow(-2),
    priority: 'alta',
    assignedTo: 'María López',
    status: 'pendiente',
    impactSummary: 'Los socios trabajadores de la consultora tributan por estimación directa simplificada, y los tramos de retención cambian.',
    riskSummary: 'Retenciones mal practicadas, recargos y sanciones en el siguiente pago fraccionado.',
    boeRef: 'BOE-A-2026-3421',
  },
  {
    id: 'm4',
    clientName: 'Clínica Dental Pérez',
    clientCIF: 'B55667788',
    regulatoryItemId: '1',
    regulatoryTitle: 'RDL IRPF autónomos',
    requiredAction: 'Verificar impacto en la base imponible de servicios sanitarios exentos de IVA y su interacción con la nueva norma',
    deadline: null,
    priority: 'baja',
    assignedTo: 'Ana Martínez',
    status: 'pendiente',
    impactSummary: 'La clínica es autónoma y presta servicios exentos de IVA; el efecto es probablemente indirecto y conviene confirmarlo.',
    riskSummary: 'Riesgo bajo: sin efecto previsto, solo verificar.',
    boeRef: 'BOE-A-2026-3421',
  },
  {
    id: 'm5',
    clientName: 'Transportes Norte S.L.',
    clientCIF: 'B99001122',
    regulatoryItemId: '6',
    regulatoryTitle: 'Circular cotizaciones parciales',
    requiredAction: 'Revisar contratos a tiempo parcial vigentes y recalcular bases de cotización aplicando los nuevos tipos desde el 1 de abril',
    deadline: daysFromNow(-2),
    priority: 'alta',
    assignedTo: 'Carlos Ruiz',
    status: 'pendiente',
    impactSummary: 'Tiene contratos a tiempo parcial y los nuevos tipos de cotización se aplican desde el 1 de abril.',
    riskSummary: 'Diferencias de cotización con la Seguridad Social y recargos.',
    boeRef: 'BOE-A-2026-3410',
  },
]

function computeStats(): DashboardStats {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const open = CLIENT_MATCHES.filter((m) => m.status === 'pendiente' || m.status === 'en_curso')
  const weekEnd = new Date(today)
  weekEnd.setDate(weekEnd.getDate() + 7)
  return {
    boeItemsToday: REGULATORY_ITEMS.length,
    activeMatches: CLIENT_MATCHES.length,
    pendingActions: open.length,
    dueThisWeek: open.filter((m) => m.deadline && new Date(m.deadline) >= today && new Date(m.deadline) <= weekEnd).length,
    overdueCount: open.filter((m) => m.deadline && new Date(m.deadline) < today).length,
  }
}

export const STATS: DashboardStats = computeStats()

export interface MockClient {
  id: string
  gestoriaId: string
  cif: string
  name: string
  cnaeCodes: string[]
  taxRegime: string | null
  entityType: string | null
  provincia: string | null
  comunidad: string | null
  convenioColectivo: string | null
  numEmployees: number
}

export const MOCK_CLIENTS: MockClient[] = [
  { id: 'c1', gestoriaId: 'demo', cif: 'B12345678', name: 'Talleres García S.L.', cnaeCodes: ['4520'], taxRegime: 'general', entityType: 'SL', provincia: 'Madrid', comunidad: 'Madrid', convenioColectivo: 'Metal', numEmployees: 12 },
  { id: 'c2', gestoriaId: 'demo', cif: 'B87654321', name: 'Restaurante El Patio S.L.', cnaeCodes: ['5610'], taxRegime: 'general', entityType: 'SL', provincia: 'Barcelona', comunidad: 'Cataluña', convenioColectivo: 'Hostelería de Cataluña', numEmployees: 8 },
  { id: 'c3', gestoriaId: 'demo', cif: 'A11223344', name: 'Consultoría Técnica S.A.', cnaeCodes: ['6200', '6900'], taxRegime: 'general', entityType: 'SA', provincia: 'Madrid', comunidad: 'Madrid', convenioColectivo: null, numEmployees: 25 },
  { id: 'c4', gestoriaId: 'demo', cif: 'B55667788', name: 'Clínica Dental Pérez', cnaeCodes: ['8621'], taxRegime: 'simplificado', entityType: 'autonomo', provincia: 'Sevilla', comunidad: 'Andalucía', convenioColectivo: null, numEmployees: 3 },
  { id: 'c5', gestoriaId: 'demo', cif: 'B99001122', name: 'Transportes Norte S.L.', cnaeCodes: ['4941'], taxRegime: 'general', entityType: 'SL', provincia: 'Bilbao', comunidad: 'País Vasco', convenioColectivo: 'Transporte de mercancías', numEmployees: 40 },
]
