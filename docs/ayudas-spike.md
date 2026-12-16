# Ayudas finder — Phase 0 spike note

Run on 2026-12-16 against the live APIs.

## BOE sumario: Section V-B
Live sumario `20261215` lists sections `1, 2A, 2B, 3, 4, 5A, 5B, 5C`.
**V-B = `5B`** ("V. Anuncios. - B. Otros anuncios oficiales"), ~51 items that day.
Extracts are titled `Extracto de la Resolución…` and print the join key as
`BDNS(Identif.):NNNNNN` in the first paragraph of the XML
(`https://www.boe.es/diario_boe/xml.php?id=BOE-B-…`). Not every V-B item is a
call, so only items titled "Extracto…" that carry a BDNS code are kept.
`5B` is exposed as `EXTRACT_SECTIONS` and is intentionally **not** added to
`RELEVANT_SECTIONS`: that set feeds the paid Claude extraction, and V-B is mostly
procurement/notice noise.

## BDNS endpoints (no auth, `vpd=GE`)
| Purpose | Request |
|---|---|
| List calls received in a date window | `GET /convocatorias/busqueda?fechaDesde=dd/MM/yyyy&fechaHasta=dd/MM/yyyy&vpd=GE&page=N&pageSize=50` (paged; `last`, `totalElements`; rows carry `numeroConvocatoria`, `descripcion`, `fechaRecepcion`, `nivel1-3`) |
| One structured record | `GET /convocatorias?numConv=<codigoBDNS>&vpd=GE` |

The window filters on `fechaRecepcion`. Rate limit: none documented; the legal
notice reserves throttling for abuse. Detail requests measured at ~0.7 s each; the
client adds a 0.3 s delay. Volume: 1,321 rows for 10–15 Dec (~220/day), so a
90-day backfill is ~20k rows (~4–5 h; run it with `--skip-existing`).

## Findings that shaped the design
- **Most rows are not open calls.** In a 50-record sample, 45 were
  `Concesión directa - instrumental` and only 5 `Concurrencia competitiva`.
  Nominative awards are skipped before the detail request.
- **`fechaFinSolicitud` population:** 36/50 (72%) overall. Excluding
  nominative/direct-award rows by title: 33/39 (85%). `presupuestoTotal`: 50/50.
  Records with no deadline are never matched; if a BOE extract exists, the
  deadline is parsed from its text and flagged **verify**. The ≥90% acceptance
  target holds for amount; for deadline it needs re-measuring on the 90-day
  backfill, restricted to competitive calls.
- **`abierto` is unreliable:** only 1/50 true, and CDTI 941239 was `false` with an
  application window running to 23 Dec 2026. The filter uses the dates instead.
- BDNS registers before BOE publishes (CDTI: received 10 Nov, `anuncios[].datPublicacion`
  19 Nov), so BOE extracts often point at calls received on earlier days; the
  ingestion fetches them directly by code so the join holds.
