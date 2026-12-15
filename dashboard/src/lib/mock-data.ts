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
  impactSummary?: string | null
  specificObligation?: string | null
  nonComplianceRisk?: string | null
  sourceUrl?: string | null
  deadline: string | null
  priority: Priority
  assignedTo: string
  status: 'pendiente' | 'en_curso' | 'completada' | 'descartada'
}

export interface DashboardStats {
  boeItemsToday: number
  activeMatches: number
  pendingActions: number
  dueThisWeek: number
  overdueCount: number
  /** ISO timestamp of the latest ingested regulatory item; null if unknown. */
  lastSyncAt: string | null
}

export const STATS: DashboardStats = {
  boeItemsToday: 47,
  activeMatches: 23,
  pendingActions: 12,
  dueThisWeek: 3,
  overdueCount: 0,
  lastSyncAt: null,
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
    publicationDate: '2026-03-21',
    effectiveDate: '2026-04-01',
    deadline: '2026-06-30',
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
    publicationDate: '2026-03-21',
    effectiveDate: '2026-01-01',
    deadline: '2026-04-15',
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
    publicationDate: '2026-03-21',
    effectiveDate: '2026-07-01',
    deadline: '2026-07-01',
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
    publicationDate: '2026-03-21',
    effectiveDate: null,
    deadline: '2026-05-31',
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
    publicationDate: '2026-03-21',
    effectiveDate: '2026-03-25',
    deadline: '2026-04-20',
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
    publicationDate: '2026-03-21',
    effectiveDate: '2026-04-01',
    deadline: '2026-03-31',
    priority: 'alta',
    affectedSectors: [],
  },
]

/** Demo deadlines are relative to today so a demo never renders everything overdue. */
function inDays(days: number): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const CLIENT_MATCHES: ClientMatch[] = [
  {
    id: 'm1',
    clientName: 'Talleres García S.L.',
    clientCIF: 'B12345678',
    regulatoryItemId: '3',
    regulatoryTitle: 'Ley facturación electrónica',
    requiredAction: 'Adaptar sistema de facturación para cumplir con la obligación de emisión electrónica',
    impactSummary: 'Como empresa con facturación a otras empresas, deberá emitir sus facturas en formato electrónico.',
    deadline: inDays(21),
    priority: 'alta',
    assignedTo: 'María López',
    status: 'pendiente',
  },
  {
    id: 'm6',
    clientName: 'Talleres García S.L.',
    clientCIF: 'B12345678',
    regulatoryItemId: '6',
    regulatoryTitle: 'Circular cotizaciones parciales',
    requiredAction: 'Revisar los dos contratos a tiempo parcial y recalcular las bases de cotización',
    deadline: inDays(3),
    priority: 'media',
    assignedTo: 'María López',
    status: 'en_curso',
  },
  {
    id: 'm7',
    clientName: 'Talleres García S.L.',
    clientCIF: 'B12345678',
    regulatoryItemId: '5',
    regulatoryTitle: 'Instrucción modelo 303',
    requiredAction: 'Presentar el modelo 303 del trimestre con las nuevas instrucciones',
    deadline: inDays(-12),
    priority: 'media',
    assignedTo: 'María López',
    status: 'completada',
  },
  {
    id: 'm2',
    clientName: 'Restaurante El Patio S.L.',
    clientCIF: 'B87654321',
    regulatoryItemId: '2',
    regulatoryTitle: 'Convenio hostelería Cataluña',
    requiredAction: 'Revisar y actualizar tablas salariales de los empleados según el nuevo convenio colectivo de hostelería',
    deadline: inDays(10),
    priority: 'media',
    assignedTo: 'Carlos Ruiz',
    status: 'en_curso',
  },
  {
    id: 'm3',
    clientName: 'Consultoría Técnica S.A.',
    clientCIF: 'A11223344',
    regulatoryItemId: '1',
    regulatoryTitle: 'RDL IRPF autónomos',
    requiredAction: 'Actualizar retenciones de IRPF en nóminas de socios trabajadores y recalcular pagos fraccionados del trimestre',
    impactSummary: 'Los socios trabajadores en estimación directa simplificada ven modificados sus tramos de retención.',
    nonComplianceRisk: 'Retenciones mal practicadas pueden suponer recargos e intereses de demora.',
    deadline: inDays(-2),
    priority: 'alta',
    assignedTo: 'María López',
    status: 'pendiente',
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
  },
  {
    id: 'm5',
    clientName: 'Transportes Norte S.L.',
    clientCIF: 'B99001122',
    regulatoryItemId: '6',
    regulatoryTitle: 'Circular cotizaciones parciales',
    requiredAction: 'Revisar contratos a tiempo parcial vigentes y recalcular bases de cotización aplicando los nuevos tipos',
    deadline: inDays(5),
    priority: 'alta',
    assignedTo: 'Carlos Ruiz',
    status: 'pendiente',
  },
]
