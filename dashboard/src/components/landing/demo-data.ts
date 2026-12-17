// Static sample world for the "Pruébalo con tu sector" section.
// Everything here is an EXAMPLE: clients and normas come from the dashboard demo
// data (src/lib/mock-data.ts, mock-aids.ts) and are labelled "Datos de ejemplo".
// No BOE reference numbers are shown, because these are not real disposiciones.

export const DEMO_STAMP = 'Mañana de ejemplo — semana del 14 de diciembre de 2026'

export interface DemoMatch {
  client: string
  norma: string
  why: string
  plazo: string
  /** Only one per sector: the deadline that carries the red stamp. */
  urgent?: boolean
}

export interface DemoAid {
  client: string
  title: string
  organo: string
  budget: string
  plazo: string
  note: string
}

export interface DemoSector {
  id: string
  label: string
  matches: DemoMatch[]
  letter: { to: string; subject: string; body: string[] }
  aid?: DemoAid
}

export const SECTORS: DemoSector[] = [
  {
    id: 'hosteleria',
    label: 'Hostelería',
    matches: [
      {
        client: 'Restaurante El Patio S.L.',
        norma: 'Circular sobre bases y tipos de cotización en contratos a tiempo parcial',
        why: 'Tiene empleados a tiempo parcial.',
        plazo: 'Vence en 3 días · 17 dic',
        urgent: true,
      },
      {
        client: 'Restaurante El Patio S.L.',
        norma: 'Convenio colectivo de hostelería: nuevas tablas salariales',
        why: 'Su convenio es el de hostelería.',
        plazo: 'Plazo · 8 ene',
      },
    ],
    letter: {
      to: 'Restaurante El Patio S.L.',
      subject: 'Cambios en la cotización de contratos a tiempo parcial',
      body: [
        'Hola, os escribimos por un cambio que afecta a vuestros contratos a tiempo parcial.',
        'La circular publicada esta semana modifica las bases y los tipos de cotización. Hay que recalcular las bases de los empleados afectados antes de la fecha indicada.',
        'Nos encargamos nosotros. Solo necesitamos que confirméis las horas contratadas de cada persona.',
      ],
    },
    aid: {
      client: 'Restaurante El Patio S.L.',
      title: 'Subvenciones para la modernización de establecimientos de hostelería',
      organo: 'Consejería de Turismo y Andalucía Exterior',
      budget: 'Presupuesto de la convocatoria: 3.500.000 €',
      plazo: 'Plazo · 19 dic',
      note: 'Por verificar: faltan la antigüedad y las deudas con AEAT y Seguridad Social.',
    },
  },
  {
    id: 'construccion',
    label: 'Construcción',
    matches: [
      {
        client: 'Reformas Alameda S.L.',
        norma: 'Ley de reforma de la Ley General Tributaria: facturación electrónica',
        why: 'Emite facturas a empresas.',
        plazo: 'Vence en 3 días · 17 dic',
        urgent: true,
      },
      {
        client: 'Reformas Alameda S.L.',
        norma: 'Instrucción sobre la presentación telemática del modelo 303',
        why: 'Presenta IVA trimestral.',
        plazo: 'Plazo · 20 ene',
      },
    ],
    letter: {
      to: 'Reformas Alameda S.L.',
      subject: 'Facturación electrónica: qué cambia para vosotros',
      body: [
        'Hola, os escribimos por una ley que cambia la forma de emitir facturas.',
        'La obligación de facturación electrónica alcanza a empresas y autónomos. Hay que adaptar el sistema con el que facturáis antes de la fecha de entrada en vigor.',
        'Os proponemos revisar juntos qué programa usáis y qué hay que cambiar.',
      ],
    },
  },
  {
    id: 'comercio',
    label: 'Comercio',
    matches: [
      {
        client: 'Comercial Ibérica S.L.',
        norma: 'Ley de reforma de la Ley General Tributaria: facturación electrónica',
        why: 'Vende a otras empresas.',
        plazo: 'Vence en 3 días · 17 dic',
        urgent: true,
      },
      {
        client: 'Comercial Ibérica S.L.',
        norma: 'Circular sobre cotización en contratos a tiempo parcial',
        why: 'Tiene personal de tienda a tiempo parcial.',
        plazo: 'Plazo · 28 dic',
      },
    ],
    letter: {
      to: 'Comercial Ibérica S.L.',
      subject: 'Facturación electrónica: qué cambia para vosotros',
      body: [
        'Hola, os escribimos por una ley que cambia la forma de emitir facturas.',
        'La obligación de facturación electrónica alcanza a empresas y autónomos. Hay que adaptar el sistema de facturación antes de la fecha de entrada en vigor.',
        'Os proponemos revisar juntos vuestro programa de caja y de facturación.',
      ],
    },
  },
  {
    id: 'transporte',
    label: 'Transporte',
    matches: [
      {
        client: 'Transportes Norte S.L.',
        norma: 'Circular sobre bases y tipos de cotización en contratos a tiempo parcial',
        why: 'Tiene conductores a tiempo parcial.',
        plazo: 'Vence en 3 días · 17 dic',
        urgent: true,
      },
      {
        client: 'Transportes Norte S.L.',
        norma: 'Instrucción sobre la presentación telemática del modelo 303',
        why: 'Presenta IVA trimestral.',
        plazo: 'Plazo · 20 ene',
      },
    ],
    letter: {
      to: 'Transportes Norte S.L.',
      subject: 'Cambios en la cotización de contratos a tiempo parcial',
      body: [
        'Hola, os escribimos por un cambio que afecta a vuestros contratos a tiempo parcial.',
        'La circular publicada esta semana modifica las bases y los tipos de cotización. Hay que recalcular las bases de los empleados afectados antes de la fecha indicada.',
        'Nos encargamos nosotros. Solo necesitamos confirmar las horas contratadas de cada persona.',
      ],
    },
  },
]
