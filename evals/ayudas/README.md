# Evaluacion del buscador de ayudas / Ayudas finder eval

Mide con que frecuencia un par (convocatoria, cliente) marcado `compatible` es realmente elegible.
**Precision primero**: un falso positivo (prometer una ayuda que no corresponde) cuesta mas que una ayuda no sugerida.

> **AVISO: EL CONJUNTO SEMILLA ES SINTETICO.** Las 17 convocatorias (codigos BDNS 990001-990017; 990013-990017 y los clientes h01-h09 son los 10 casos dificiles de la revision),
> los 20 clientes y las 74 etiquetas de este directorio las ha escrito un asistente, no un gestor.
> No son la verdad de campo. Sirven para probar el arnes y detectar regresiones gruesas.
> Todas las filas llevan `labelled_by = "SEED-SYNTHETIC (no es un gestor)"`.
> Antes de usar el gate para decidir publicar, sustituye/amplia con etiquetas de gestores reales
> sobre convocatorias y clientes reales (ver `labelling_guide.md`).

## Como ejecutarlo

```bash
python3 scripts/eval_ayudas.py                      # informe + escribe evals/ayudas/last_run.json
python3 scripts/eval_ayudas.py --gate               # exit 1 si el ship gate falla
python3 scripts/eval_ayudas.py --verify --fake-llm  # incluye el verificador (stub offline, siempre 'confirma')
python3 scripts/eval_ayudas.py --verify             # verificador real (usa la API de Claude)
python3 scripts/eval_ayudas.py --min-precision 0.95 --min-n 40 --today 2026-12-01
python3 -m pytest -q tests/test_eval_ayudas.py
```

La fecha de evaluacion esta fijada a **2026-12-01** (`--today`) para que los plazos de las
convocatorias sinteticas sean reproducibles. El filtro se llama con `include_discarded=True` y,
si existe `calls/<id>.requirements.json`, con `requirements=`. Si el filtro instalado no acepta
esos argumentos, el script los omite y lo anota en el informe.

## Estructura

| Fichero | Contenido |
| --- | --- |
| `golden_set.jsonl` | una etiqueta por linea: `call_id, client_id, label, reason, labelled_by, notes` |
| `clients.json` | perfiles de clientes (columnas de `clients` + `metadata`) |
| `calls/<id>.json` | registro tipo BDNS (mismo formato que `tests/fixtures/bdns_convocatoria_941239.json`) |
| `calls/<id>.txt` | texto del extracto en castellano (fuente de las citas) |
| `calls/<id>.requirements.json` | opcional: `CallRequirements` escrito a mano; cada `quote` aparece literal en el `.txt` (lo comprueba un test) |
| `metrics.py`, `dataset.py` | metricas, `ship_gate`, cargadores |
| `last_run.json` | ultima ejecucion (generado; no versionar) |

## Formato de etiqueta

```json
{"call_id": "990001", "client_id": "c03", "label": "no_elegible", "reason": "tamano", "labelled_by": "Ana (gestoria X)", "notes": "120 empleados; las bases exigen <50"}
```

- `label`: `elegible` | `no_elegible` | `incierto` (ver `labelling_guide.md`).
- `reason`: motivo principal. Valores: `sector, territorio, beneficiario, plazo, tamano, facturacion,
  antiguedad, inversion_minima, deudas_aeat_ss, de_minimis, proyecto_financiable, otro`;
  para `elegible` usa `todos_requisitos_cumplidos`; para `incierto`, el dato que falta.
- Un par `(call_id, client_id)` solo puede aparecer una vez.

## Metricas (en `metrics.py`)

- `precision_compatible` = elegible / (elegible + no_elegible) entre los pares etiquetados que quedan `compatible`
  (tras el verificador, que solo puede bajar de nivel). `incierto` se excluye pero se informa (`compatible.incierto`, `incierto_pairs`).
- `recall_compatible` y `recall_surfaced` (elegibles en `compatible` / en `compatible + por_verificar`).
- `false_positives`: lista de pares `compatible` que no son elegibles.
- `por_verificar`: reparto por etiqueta real.
- `missed_opportunities` / `leak_rate`: elegibles descartadas (oportunidades perdidas), separadas de los falsos positivos.
  `negatives_rejected_rate`: no elegibles correctamente descartadas.
- `coverage`: pares etiquetados para los que el filtro devolvio algo (los ausentes cuentan como `descartada`).
- `by_call`, `by_reason`: errores (FP + perdidas) por convocatoria y por motivo.
- `ship_gate(metrics, min_precision=0.90, min_n=20)`: FALLA si hay menos de `min_n` pares `compatible`
  etiquetados (muestra insuficiente) o si la precision es inferior al minimo. Informa el intervalo de Wilson 95%.
  Con la semilla (14 `compatible` etiquetados) el gate falla por tamano de muestra a proposito.

## Casos dificiles incluidos en la semilla

Requisito oculto en el texto que el BDNS no muestra (990001 c03: <50 empleados; 990007 c08: producción primaria excluida),
exclusion por deudas (990002 c06, 990008 c06, 990007 c06 no citada en el extracto), umbrales en el limite
(990006 c01 exactamente dos anos; 990007 c03 exactamente 300.000 EUR; 990005 c07 1,9 M vs 2 M),
de minimis acumulado, convocatoria cerrada (990012) y datos del cliente ausentes (c10 sin metadata, c05 y c09 parciales) -> `incierto`.
