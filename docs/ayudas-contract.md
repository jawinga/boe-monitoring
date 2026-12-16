# Ayudas finder — confidence contract

Goal: help a gestoría spot financial aid for clients **without over-promising**.
Precision beats recall. When unsure, say "por verificar", never "compatible".

## Pipeline (in order)
1. **Ingest** (exists): BDNS call + BOE V-B extract → `convocatorias`.
2. **Requirement extraction** (LLM, `ingestion/aid_requirements.py`): reads the extract / bases text and
   returns `CallRequirements`. Every requirement carries a **verbatim quote**; code verifies the quote occurs
   in the source (whitespace/accent-insensitive). Unverifiable items are dropped. Truncated text → `complete=False`.
3. **Deterministic checks** (`matching/ayudas_filter.py`): hard negatives drop the pair (closed call, sector,
   territory, beneficiary type). Everything else becomes a list of `RequirementCheck` (cumple / no_cumple / desconocido),
   built from BDNS structured fields + `CallRequirements` + client profile (`clients` columns and `clients.metadata`).
4. **LLM verifier** (`matching/aid_verifier.py`): an independent, adversarial audit of each candidate that would
   be `compatible`. It may only *downgrade* (compatible → por_verificar, or → descartada). It can never upgrade.
5. **Gestor confirms** in the dashboard before any client email. Drafts say "posible ayuda, hay que confirmar requisitos".

## Tiers
- `compatible`: every check is `cumple`, `complete=True`, verifier `confirma`. Only tier eligible for a client email draft.
- `por_verificar`: no `no_cumple`, but ≥1 `desconocido` (or verifier `duda`, or incomplete requirements, or computed deadline).
- `descartada`: any `no_cumple` on a hard requirement, or verifier `rechaza`. Stored for audit, hidden by default.

## Hard rules (never break)
- Amount and deadline: **BDNS structured fields only**. A deadline parsed from text is always `deadline_verify=True`.
- `presupuesto_total` is the **call's total budget**. Label it "Presupuesto total de la convocatoria".
  Never present it as what a client could receive. `max_per_beneficiary_*` is shown only with a verified quote.
- No percentage / score is shown to users. `fit_score` is for sorting only.
- Missing client data → `desconocido` with `needs_client_field`, never `cumple`.
- LLM output is validated with pydantic; quotes are verified in code; the LLM never sets amount, deadline or tier upward.
- Copy never says "tienes derecho", "te corresponde", "hay X € para ti". Use "posible ayuda", "podría encajar".
- Client facts live in `clients.metadata`: `facturacion_anual` (EUR number), `fecha_constitucion` (ISO date),
  `tamano_pyme` (micro|pequena|mediana|grande), `de_minimis_usado_eur` (number), `al_corriente_aeat_ss` (true|false).

## Interfaces (stable)
- `matching.models`: `AidTier, CheckStatus, RequirementCheck, VerifierVerdict, ExtractedRequirement, CallRequirements, AidMatch`.
- `matching.ayudas_filter.ayudas_filter(conv, clients, today=None, requirements: CallRequirements | None = None) -> list[tuple[Client, AidMatch]]`
  (returns compatible + por_verificar; descartada only if `include_discarded=True`).
- `ingestion.aid_requirements.extract_requirements(conv, source_text, llm=None) -> CallRequirements`.
- `matching.aid_verifier.verify_match(conv, client, match, requirements, llm=None) -> VerifierVerdict`.
  `llm` is an injectable callable `(system: str, user: str, max_tokens: int, schema) -> (dict, usage)`;
  default wraps `lib.claude_client.call_claude_json`. Tests inject fakes — never hit the network.
- DB: `convocatorias.requirements/source_text/source_hash`, `aid_matches.tier/checks/verifier_verdict/...` (migration 007).
