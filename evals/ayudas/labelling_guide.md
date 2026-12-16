# Guia de etiquetado para gestores

Objetivo: decir, con tu criterio profesional, si un cliente **podria solicitar y recibir** una ayuda concreta.
Se etiqueta un par (convocatoria, cliente) por linea de `golden_set.jsonl`; se puede editar en una hoja de calculo
(columnas `call_id, client_id, label, reason, labelled_by, notes`) y exportar de nuevo a JSONL (una fila JSON por linea).
Las filas del conjunto actual son sinteticas (`SEED-SYNTHETIC`): no las tomes como referencia.

## Que etiqueta poner

- **elegible**: con los datos que tienes del cliente, cumple todos los requisitos de las bases (beneficiario, sector,
  territorio, plazo, tamano, facturacion, antiguedad, estar al corriente con AEAT/SS, techo de minimis...) y
  no concurre ninguna exclusion. No hace falta que la ayuda sea buena idea: solo que pudiera solicitarla.
- **no_elegible**: incumple al menos un requisito o cae en una exclusion. Incluye las exclusiones generales de la
  Ley General de Subvenciones (p. ej. no estar al corriente con Hacienda/Seguridad Social) aunque el extracto no las repita.
- **incierto**: no puedes decidirlo con lo que consta (falta un dato del cliente, el texto es ambiguo, depende de un
  proyecto aun no definido). No lo fuerces: `incierto` se excluye del calculo de precision y nos dice que dato pedir.

## Reglas practicas

1. Lee el texto completo (`calls/<id>.txt`), no solo el titulo ni los campos del BDNS: los requisitos clave suelen estar en el texto.
2. Umbrales: respeta la redaccion exacta. "inferior a" excluye el valor igual; "no superior a" / "no podra superar" lo admite.
3. Minimis: suma lo ya recibido (`de_minimis_usado_eur`) mas la ayuda maxima por beneficiario y compara con el techo.
4. Plazo: si ya ha cerrado en la fecha de evaluacion, `no_elegible` con motivo `plazo`.
5. Dato ausente que decide el resultado -> `incierto` (motivo = dato que falta). Dato ausente irrelevante -> ignorarlo.
6. Si un requisito claro ya se incumple, es `no_elegible` aunque falten otros datos.

## Campos

- `reason`: motivo principal; valores en el README. Para `elegible`: `todos_requisitos_cumplidos`.
- `labelled_by`: tu nombre/gestoria (obligatorio para etiquetas reales; permite medir el acuerdo entre gestores).
- `notes`: una frase con el porque, citando el texto si es posible. Marca los casos limite con `LIMITE:`.

## Calidad

- Idealmente dos gestores etiquetan el mismo 20 % de los pares; los desacuerdos se resuelven y se anotan.
- Incluye tanto casos obvios como trampas (requisito oculto, umbral exacto, exclusion por deudas).
- Se necesitan al menos 20 pares `compatible` etiquetados como elegible/no_elegible para que el ship gate sea concluyente.
