import type { AidMatchRow } from './queries'

// Demo / no-DB mode data for the ayudas view. Covers the three tiers and
// every check status. Deadlines are relative to today so nothing renders closed.

function daysFromToday(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function seed(): AidMatchRow[] {
  const base = {
    snoozedUntil: null,
    assignee: null,
    status: 'pendiente' as const,
    discardReason: null,
    fitScore: 0.5,
    fitReasons: [] as string[],
    failedRequirements: [] as string[],
  }
  return [
    {
      ...base,
      id: 'a1',
      clientId: 'c3',
      clientName: 'Consultoría Técnica S.A.',
      clientCIF: 'A11223344',
      convocatoriaId: '900001',
      title: 'Ayudas a la digitalización de pymes — Kit Digital Cataluña 2026',
      organo: 'Departament d’Empresa i Treball',
      amountDisplay: '12.000.000 €',
      presupuestoTotalDisplay: '12.000.000 €',
      maxPerBeneficiaryDisplay: '12.000 €',
      maxPerBeneficiaryQuote: 'La cuantía máxima de la ayuda por beneficiario será de 12.000 euros.',
      deadline: daysFromToday(21),
      deadlineVerify: false,
      fitScore: 0.92,
      tier: 'compatible',
      checks: [
        { key: 'territorio', kind: 'territorio', label: 'Empresa con sede en Cataluña', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'Barcelona (Cataluña)', needsClientField: null },
        { key: 'sector', kind: 'sector', label: 'Actividad dentro de los sectores subvencionables', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'CNAE 7022', needsClientField: null },
        { key: 'tamano', kind: 'tamano', label: 'Pequeña o mediana empresa', status: 'cumple', source: 'bases', evidenceQuote: 'Podrán ser beneficiarias las pequeñas y medianas empresas, según la definición del Anexo I del Reglamento (UE) 651/2014.', clientValue: 'Mediana', needsClientField: null },
        { key: 'facturacion_max', kind: 'facturacion', label: 'Facturación anual inferior a 50 M€', status: 'cumple', source: 'bases', evidenceQuote: 'cuyo volumen de negocio anual no exceda de 50 millones de euros', clientValue: '4,2 M€', needsClientField: null },
      ],
      verifierVerdict: {
        verdict: 'confirma',
        reasons: ['El tamaño y la facturación del cliente encajan con los límites de las bases.'],
        contradictedCheckKeys: [],
        missingInfo: ['Comprobar en las bases que el proyecto concreto es subvencionable.'],
        model: 'mock',
      },
      boeCve: 'BOE-B-2026-90001',
      urlBdns: 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/900001',
      boeUrl: 'https://www.boe.es/diario_boe/txt.php?id=BOE-B-2026-90001',
    },
    {
      ...base,
      id: 'a2',
      clientId: 'c2',
      clientName: 'Restaurante El Patio S.L.',
      clientCIF: 'B87654321',
      convocatoriaId: '900002',
      title: 'Subvenciones para la modernización de establecimientos de hostelería en Andalucía',
      organo: 'Consejería de Turismo y Andalucía Exterior',
      amountDisplay: '3.500.000 €',
      presupuestoTotalDisplay: '3.500.000 €',
      maxPerBeneficiaryDisplay: null,
      maxPerBeneficiaryQuote: null,
      deadline: daysFromToday(5),
      deadlineVerify: true,
      fitScore: 0.7,
      tier: 'por_verificar',
      checks: [
        { key: 'territorio', kind: 'territorio', label: 'Establecimiento ubicado en Andalucía', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'Sevilla (Andalucía)', needsClientField: null },
        { key: 'sector', kind: 'sector', label: 'Actividad de hostelería (CNAE 56)', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'CNAE 5610', needsClientField: null },
        { key: 'antiguedad', kind: 'antiguedad', label: 'Antigüedad mínima de 2 años', status: 'desconocido', source: 'bases', evidenceQuote: 'las empresas deberán haber iniciado su actividad con una antelación mínima de dos años a la fecha de la solicitud', clientValue: null, needsClientField: 'fecha_constitucion' },
        { key: 'deudas', kind: 'deudas_aeat_ss', label: 'Al corriente de obligaciones con AEAT y Seguridad Social', status: 'desconocido', source: 'bases', evidenceQuote: 'no tener deudas pendientes con la Agencia Estatal de Administración Tributaria ni con la Seguridad Social', clientValue: null, needsClientField: 'al_corriente_aeat_ss' },
        { key: 'de_minimis', kind: 'de_minimis', label: 'Ayudas de minimis recibidas en 3 años por debajo de 300.000 €', status: 'desconocido', source: 'bases', evidenceQuote: 'la suma de las ayudas de minimis percibidas en los tres últimos ejercicios fiscales no podrá superar los 300.000 euros', clientValue: null, needsClientField: 'de_minimis_usado_eur' },
      ],
      verifierVerdict: {
        verdict: 'duda',
        reasons: ['Faltan datos del cliente para comprobar la antigüedad y las ayudas de minimis.'],
        contradictedCheckKeys: [],
        missingInfo: ['Fecha de constitución del cliente', 'Ayudas de minimis recibidas en los últimos 3 años'],
        model: 'mock',
      },
      boeCve: 'BOE-B-2026-90002',
      urlBdns: 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/900002',
      boeUrl: 'https://www.boe.es/diario_boe/txt.php?id=BOE-B-2026-90002',
    },
    {
      ...base,
      id: 'a3',
      clientId: 'c1',
      clientName: 'Talleres García S.L.',
      clientCIF: 'B12345678',
      convocatoriaId: '900003',
      title: 'Ayudas a la eficiencia energética en la industria — Comunidad de Madrid',
      organo: 'Consejería de Economía, Hacienda y Empleo',
      amountDisplay: 'Importe no indicado',
      presupuestoTotalDisplay: null,
      maxPerBeneficiaryDisplay: null,
      maxPerBeneficiaryQuote: null,
      deadline: daysFromToday(40),
      deadlineVerify: false,
      fitScore: 0.4,
      tier: 'por_verificar',
      checks: [
        { key: 'territorio', kind: 'territorio', label: 'Centro de trabajo en la Comunidad de Madrid', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'Madrid', needsClientField: null },
        { key: 'inversion_minima', kind: 'inversion_minima', label: 'Inversión mínima de 20.000 €', status: 'desconocido', source: 'bases', evidenceQuote: 'La inversión mínima subvencionable será de 20.000 euros por proyecto.', clientValue: null, needsClientField: null },
        { key: 'tamano', kind: 'tamano', label: 'Pequeña o mediana empresa', status: 'desconocido', source: 'bases', evidenceQuote: 'Serán beneficiarias las PYME industriales', clientValue: null, needsClientField: 'tamano_pyme' },
      ],
      verifierVerdict: null,
      boeCve: null,
      urlBdns: 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/900003',
      boeUrl: null,
    },
    {
      ...base,
      id: 'a4',
      clientId: 'c5',
      clientName: 'Transportes Norte S.L.',
      clientCIF: 'B99001122',
      convocatoriaId: '900004',
      title: 'Ayudas a startups tecnológicas de reciente creación (Euskadi)',
      organo: 'SPRI — Agencia Vasca de Desarrollo Empresarial',
      amountDisplay: '2.000.000 €',
      presupuestoTotalDisplay: '2.000.000 €',
      maxPerBeneficiaryDisplay: null,
      maxPerBeneficiaryQuote: null,
      deadline: daysFromToday(15),
      deadlineVerify: false,
      fitScore: 0.3,
      tier: 'descartada',
      checks: [
        { key: 'territorio', kind: 'territorio', label: 'Sede en el País Vasco', status: 'cumple', source: 'bdns', evidenceQuote: null, clientValue: 'Bizkaia (País Vasco)', needsClientField: null },
        { key: 'antiguedad_max', kind: 'antiguedad', label: 'Empresa constituida hace menos de 3 años', status: 'no_cumple', source: 'bases', evidenceQuote: 'empresas cuya constitución no supere los tres años de antigüedad', clientValue: 'Constituida en 2009', needsClientField: null },
      ],
      verifierVerdict: {
        verdict: 'rechaza',
        reasons: ['El cliente supera la antigüedad máxima exigida por las bases.'],
        contradictedCheckKeys: ['antiguedad_max'],
        missingInfo: [],
        model: 'mock',
      },
      boeCve: 'BOE-B-2026-90004',
      urlBdns: 'https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/900004',
      boeUrl: 'https://www.boe.es/diario_boe/txt.php?id=BOE-B-2026-90004',
    },
  ]
}

// Shared between route handlers and pages (separate module copies in Next).
const g = globalThis as unknown as { __boeDemoAids?: AidMatchRow[] }
export const MOCK_AIDS: AidMatchRow[] = (g.__boeDemoAids ??= seed())
