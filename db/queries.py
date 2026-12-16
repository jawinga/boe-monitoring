"""Reusable query functions."""
from ingestion.models import BOEExtracto, Convocatoria, RegulatoryItem
from matching.models import AidMatch, CallRequirements, Match
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from db.models import Client, Gestoria


def upsert_regulatory_item(conn: Connection, item: RegulatoryItem) -> None:
    sql = """
        INSERT INTO regulatory_items (
            identificador, source, publication_date, section, department,
            title, full_text_url, full_text, ai_summary,
            affected_sectors, affected_entity_types, geographic_scope,
            effective_date, modifies_law, deadline, convenios_colectivos,
            relevant_for_businesses, is_subvencion, extraction_model
        ) VALUES (
            %(identificador)s, %(source)s, %(publication_date)s, %(section)s, %(department)s,
            %(title)s, %(full_text_url)s, %(full_text)s, %(ai_summary)s,
            %(affected_sectors)s, %(affected_entity_types)s, %(geographic_scope)s,
            %(effective_date)s, %(modifies_law)s, %(deadline)s, %(convenios_colectivos)s,
            %(relevant_for_businesses)s, %(is_subvencion)s, %(extraction_model)s
        )
        ON CONFLICT (identificador) DO UPDATE SET
            ai_summary            = EXCLUDED.ai_summary,
            affected_sectors      = EXCLUDED.affected_sectors,
            affected_entity_types = EXCLUDED.affected_entity_types,
            geographic_scope      = EXCLUDED.geographic_scope,
            effective_date        = EXCLUDED.effective_date,
            modifies_law          = EXCLUDED.modifies_law,
            deadline              = EXCLUDED.deadline,
            convenios_colectivos  = EXCLUDED.convenios_colectivos,
            relevant_for_businesses = EXCLUDED.relevant_for_businesses,
            is_subvencion         = EXCLUDED.is_subvencion,
            full_text             = EXCLUDED.full_text,
            extraction_model      = EXCLUDED.extraction_model
    """
    with conn.cursor() as cur:
        cur.execute(sql, item.model_dump())


def get_existing_identificadores(conn: Connection, identificadores: list[str]) -> set[str]:
    """Return which of the given BOE identificadores are already stored."""
    if not identificadores:
        return set()
    sql = "SELECT identificador FROM regulatory_items WHERE identificador = ANY(%(ids)s)"
    with conn.cursor() as cur:
        cur.execute(sql, {"ids": identificadores})
        return {row[0] for row in cur.fetchall()}


def get_matched_client_ids(conn: Connection, regulatory_item_id) -> set:
    """Return client ids that already have a match row for this regulatory item."""
    sql = "SELECT client_id FROM matches WHERE regulatory_item_id = %(item_id)s"
    with conn.cursor() as cur:
        cur.execute(sql, {"item_id": regulatory_item_id})
        return {row[0] for row in cur.fetchall()}


def get_regulatory_items_by_date(conn: Connection, date: str) -> list[RegulatoryItem]:
    sql = "SELECT * FROM regulatory_items WHERE publication_date = %(date)s"
    _fields = set(RegulatoryItem.model_fields)
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"date": date})
        rows = cur.fetchall()
    return [RegulatoryItem(**{k: v for k, v in row.items() if k in _fields}) for row in rows]


def get_clients_by_gestoria(conn: Connection, gestoria_id) -> list[Client]:
    sql = "SELECT * FROM clients WHERE gestoria_id = %(gestoria_id)s"
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"gestoria_id": gestoria_id})
        rows = cur.fetchall()
    return [Client(**row) for row in rows]


def get_all_gestorías(conn: Connection) -> list[Gestoria]:
    sql = "SELECT * FROM gestorias ORDER BY name"
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql)
        rows = cur.fetchall()
    return [Gestoria(**row) for row in rows]


def get_candidate_clients(conn: Connection, item: RegulatoryItem) -> list[Client]:
    sql = """
        SELECT * FROM clients
        WHERE cnae_codes && %(affected_sectors)s
           OR provincia = ANY(%(geographic_scope)s)
           OR entity_type = ANY(%(affected_entity_types)s)
    """
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {
            "affected_sectors": item.affected_sectors,
            "geographic_scope": item.geographic_scope,
            "affected_entity_types": item.affected_entity_types,
        })
        rows = cur.fetchall()
    return [Client(**row) for row in rows]
    

def upsert_match(conn: Connection, match: Match) -> None:
    sql = """
        INSERT INTO matches (
            regulatory_item_id, client_id, gestoria_id, match_confidence,
            impact_summary, required_action, deadline,
            priority, assigned_to, status, gestoria_feedback
        ) VALUES (
            %(regulatory_item_id)s, %(client_id)s, %(gestoria_id)s, %(match_confidence)s,
            %(impact_summary)s, %(required_action)s, %(deadline)s,
            %(priority)s, %(assigned_to)s, %(status)s, %(gestoria_feedback)s
        )
        ON CONFLICT (regulatory_item_id, client_id) DO UPDATE SET
            match_confidence  = EXCLUDED.match_confidence,
            impact_summary    = EXCLUDED.impact_summary,
            required_action   = EXCLUDED.required_action,
            deadline          = EXCLUDED.deadline,
            priority          = EXCLUDED.priority,
            updated_at        = now()
        -- status, assigned_to and gestoria_feedback are owned by the
        -- gestoría team once the match exists: a re-run must never reset
        -- 'en_curso'/'completada' back to 'pendiente' or undo a reassignment.
    """
    with conn.cursor() as cur:
        cur.execute(sql, match.model_dump())

def get_matches_by_gestoria(conn: Connection, gestoria_id) -> list[Match]:
    _fields = set(Match.model_fields)
    sql = "SELECT * FROM matches WHERE gestoria_id = %(gestoria_id)s"
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"gestoria_id": gestoria_id})
        rows = cur.fetchall()
    return [Match(**{k: v for k, v in row.items() if k in _fields}) for row in rows]

# ── Ayudas finder ────────────────────────────────────────────────

def upsert_convocatoria(conn: Connection, conv: Convocatoria) -> None:
    sql = """
        INSERT INTO convocatorias (
            codigo_bdns, titulo, organo_nivel1, organo_nivel2, organo_nivel3,
            tipo_convocatoria, presupuesto_total, fecha_inicio_solicitud,
            fecha_fin_solicitud, fecha_fin_calculada, fecha_fin_verificar,
            tipos_beneficiarios, sectores, regiones, descripcion_finalidad,
            fondos, mrr, abierto, url_bdns, boe_cve, boe_url, fecha_recepcion,
            fecha_publicacion_boe, raw
        ) VALUES (
            %(codigo_bdns)s, %(titulo)s, %(organo_nivel1)s, %(organo_nivel2)s, %(organo_nivel3)s,
            %(tipo_convocatoria)s, %(presupuesto_total)s, %(fecha_inicio_solicitud)s,
            %(fecha_fin_solicitud)s, %(fecha_fin_calculada)s, %(fecha_fin_verificar)s,
            %(tipos_beneficiarios)s, %(sectores)s, %(regiones)s, %(descripcion_finalidad)s,
            %(fondos)s, %(mrr)s, %(abierto)s, %(url_bdns)s, %(boe_cve)s, %(boe_url)s,
            %(fecha_recepcion)s, %(fecha_publicacion_boe)s, %(raw)s
        )
        ON CONFLICT (codigo_bdns) DO UPDATE SET
            titulo = EXCLUDED.titulo,
            organo_nivel1 = EXCLUDED.organo_nivel1,
            organo_nivel2 = EXCLUDED.organo_nivel2,
            organo_nivel3 = EXCLUDED.organo_nivel3,
            tipo_convocatoria = EXCLUDED.tipo_convocatoria,
            presupuesto_total = EXCLUDED.presupuesto_total,
            fecha_inicio_solicitud = EXCLUDED.fecha_inicio_solicitud,
            fecha_fin_solicitud = EXCLUDED.fecha_fin_solicitud,
            fecha_fin_calculada = EXCLUDED.fecha_fin_calculada,
            fecha_fin_verificar = EXCLUDED.fecha_fin_verificar,
            tipos_beneficiarios = EXCLUDED.tipos_beneficiarios,
            sectores = EXCLUDED.sectores,
            regiones = EXCLUDED.regiones,
            descripcion_finalidad = EXCLUDED.descripcion_finalidad,
            fondos = EXCLUDED.fondos,
            mrr = EXCLUDED.mrr,
            abierto = EXCLUDED.abierto,
            boe_cve = COALESCE(EXCLUDED.boe_cve, convocatorias.boe_cve),
            boe_url = COALESCE(EXCLUDED.boe_url, convocatorias.boe_url),
            fecha_publicacion_boe = COALESCE(
                EXCLUDED.fecha_publicacion_boe, convocatorias.fecha_publicacion_boe),
            raw = EXCLUDED.raw,
            updated_at = now()
    """
    params = conv.model_dump()
    params["sectores"] = Jsonb(conv.sectores)
    params["raw"] = Jsonb(conv.raw) if conv.raw is not None else None
    with conn.cursor() as cur:
        cur.execute(sql, params)


def get_existing_convocatoria_codes(conn: Connection, codes: list[str]) -> set[str]:
    if not codes:
        return set()
    with conn.cursor() as cur:
        cur.execute(
            "SELECT codigo_bdns FROM convocatorias WHERE codigo_bdns = ANY(%(c)s)", {"c": codes}
        )
        return {row[0] for row in cur.fetchall()}


def upsert_boe_extracto(conn: Connection, extracto: BOEExtracto) -> None:
    sql = """
        INSERT INTO boe_extractos (
            identificador, codigo_bdns, titulo, departamento, publication_date, url
        ) VALUES (
            %(identificador)s, %(codigo_bdns)s, %(titulo)s, %(departamento)s,
            %(publication_date)s, %(url)s
        )
        ON CONFLICT (identificador) DO UPDATE SET
            codigo_bdns = EXCLUDED.codigo_bdns, titulo = EXCLUDED.titulo
    """
    with conn.cursor() as cur:
        cur.execute(sql, extracto.model_dump())


def link_extractos_to_convocatorias(conn: Connection) -> int:
    """Copy BOE cve/url/legal publication date from V-B extracts onto the
    matching convocatoria (the join key is the BDNS code)."""
    sql = """
        UPDATE convocatorias c SET
            boe_cve = e.identificador,
            boe_url = COALESCE(e.url, c.boe_url),
            fecha_publicacion_boe = e.publication_date,
            updated_at = now()
        FROM boe_extractos e
        WHERE e.codigo_bdns = c.codigo_bdns
          AND (c.boe_cve IS DISTINCT FROM e.identificador
               OR c.fecha_publicacion_boe IS DISTINCT FROM e.publication_date)
    """
    with conn.cursor() as cur:
        cur.execute(sql)
        return cur.rowcount


def get_missing_bdns_extractos(conn: Connection, desde, hasta) -> list[dict]:
    """Completeness cross-check: V-B extracts whose BDNS code has no
    convocatorias row (or that carry no BDNS code at all)."""
    sql = """
        SELECT e.identificador, e.codigo_bdns, e.titulo, e.publication_date
        FROM boe_extractos e
        LEFT JOIN convocatorias c ON c.codigo_bdns = e.codigo_bdns
        WHERE e.publication_date BETWEEN %(desde)s AND %(hasta)s
          AND c.codigo_bdns IS NULL
        ORDER BY e.publication_date, e.identificador
    """
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"desde": desde, "hasta": hasta})
        return cur.fetchall()


def get_open_convocatorias(conn: Connection, today) -> list[Convocatoria]:
    """Calls whose (BDNS or calculated) deadline has not passed."""
    sql = """
        SELECT * FROM convocatorias
        WHERE COALESCE(fecha_fin_solicitud, fecha_fin_calculada) >= %(today)s
    """
    _fields = set(Convocatoria.model_fields)
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(sql, {"today": today})
        rows = cur.fetchall()
    return [Convocatoria(**{k: v for k, v in row.items() if k in _fields}) for row in rows]


def get_convocatoria_requirements(conn: Connection, codes: list[str]) -> dict[str, CallRequirements]:
    """Quote-verified requirements (convocatorias.requirements JSONB) by BDNS code.
    Calls without extracted requirements, or with an invalid payload, are omitted."""
    if not codes:
        return {}
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute(
            "SELECT codigo_bdns, requirements FROM convocatorias "
            "WHERE codigo_bdns = ANY(%(c)s) AND requirements IS NOT NULL",
            {"c": codes},
        )
        rows = cur.fetchall()
    out: dict[str, CallRequirements] = {}
    for row in rows:
        try:
            out[row["codigo_bdns"]] = CallRequirements.model_validate(row["requirements"])
        except ValueError:
            continue  # unreadable payload: treat as not extracted (never compatible)
    return out


def upsert_aid_match(conn: Connection, match: AidMatch) -> None:
    sql = """
        INSERT INTO aid_matches (
            convocatoria_id, client_id, gestoria_id, fit_score, fit_reasons,
            failed_requirements, amount_display, deadline, deadline_verify,
            tier, checks, presupuesto_total_display, max_per_beneficiary_display,
            max_per_beneficiary_quote, verifier_verdict
        ) VALUES (
            %(convocatoria_id)s, %(client_id)s, %(gestoria_id)s, %(fit_score)s, %(fit_reasons)s,
            %(failed_requirements)s, %(amount_display)s, %(deadline)s, %(deadline_verify)s,
            %(tier)s, %(checks)s, %(presupuesto_total_display)s, %(max_per_beneficiary_display)s,
            %(max_per_beneficiary_quote)s, %(verifier_verdict)s
        )
        ON CONFLICT (convocatoria_id, client_id) DO UPDATE SET
            fit_score = EXCLUDED.fit_score,
            fit_reasons = EXCLUDED.fit_reasons,
            failed_requirements = EXCLUDED.failed_requirements,
            amount_display = EXCLUDED.amount_display,
            deadline = EXCLUDED.deadline,
            deadline_verify = EXCLUDED.deadline_verify,
            tier = EXCLUDED.tier,
            checks = EXCLUDED.checks,
            presupuesto_total_display = EXCLUDED.presupuesto_total_display,
            max_per_beneficiary_display = EXCLUDED.max_per_beneficiary_display,
            max_per_beneficiary_quote = EXCLUDED.max_per_beneficiary_quote,
            verifier_verdict = EXCLUDED.verifier_verdict,
            updated_at = now()
        -- status, assignee, snoozed_until, gestoria_feedback and discard_reason belong
        -- to the gestoría team: a re-run must never reset or undo them.
    """
    params = match.model_dump(mode="json")
    params["deadline"] = match.deadline
    params["checks"] = Jsonb(params["checks"])
    params["verifier_verdict"] = (
        Jsonb(params["verifier_verdict"]) if params["verifier_verdict"] is not None else None
    )
    with conn.cursor() as cur:
        cur.execute(sql, params)


def delete_stale_aid_matches(conn: Connection, keep: set[tuple[str, object]]) -> int:
    """Remove still-untouched ('pendiente', unassigned) aid matches that the
    current filter no longer produces (e.g. client profile changed, call closed
    or corrected in BDNS). Team-owned rows are never deleted."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, convocatoria_id, client_id FROM aid_matches "
            "WHERE status = 'pendiente' AND assignee IS NULL AND snoozed_until IS NULL"
        )
        stale = [r[0] for r in cur.fetchall() if (r[1], r[2]) not in keep]
        if stale:
            cur.execute("DELETE FROM aid_matches WHERE id = ANY(%(ids)s)", {"ids": stale})
        return len(stale)
