// Static sample world for the "Pruébalo con tu sector" section.
// Everything here is an EXAMPLE: clients and normas come from the dashboard demo
// data (src/lib/mock-data.ts) and are labelled "Datos de ejemplo".
// No BOE reference numbers are shown, because these are not real disposiciones.

export const DEMO_STAMP = 'Mañana de ejemplo — semana del 14 de diciembre'

export interface DemoSector {
  id: string
  label: string
  /** The morning at a glance, e.g. "3 cartas listas, 1 urgente". */
  summary: string
  /** The single urgent match: the hero of the sheet. */
  client: string
  norma: string
  /** Text inside the red stamp. */
  stamp: string
}

export const SECTORS: DemoSector[] = [
  {
    id: 'hosteleria',
    label: 'Hostelería',
    summary: '3 cartas listas, 1 urgente',
    client: 'Restaurante El Patio S.L.',
    norma: 'Cotización en contratos a tiempo parcial',
    stamp: 'Vence en 3 días',
  },
  {
    id: 'construccion',
    label: 'Construcción',
    summary: '3 cartas listas, 1 urgente',
    client: 'Reformas Alameda S.L.',
    norma: 'Facturación electrónica',
    stamp: 'Vence en 3 días',
  },
  {
    id: 'comercio',
    label: 'Comercio',
    summary: '3 cartas listas, 1 urgente',
    client: 'Comercial Ibérica S.L.',
    norma: 'Facturación electrónica',
    stamp: 'Vence en 3 días',
  },
  {
    id: 'transporte',
    label: 'Transporte',
    summary: '3 cartas listas, 1 urgente',
    client: 'Transportes Norte S.L.',
    norma: 'Cotización en contratos a tiempo parcial',
    stamp: 'Vence en 3 días',
  },
]
