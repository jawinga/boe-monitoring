"""Reusable query functions."""
from ingestion.models import RegulatoryItem
from matching.models import Match
from psycopg import Connection
from psycopg.rows import dict_row
from db.models import Client, Gestoria


def upsert_regulatory_item(conn: Connection, item: RegulatoryItem) -> None:
    sql = """
        INSERT INTO regulatory_items (
            identificador, source, publication_date, section, department,
            title, full_text_url, full_text, ai_summary,
            affected_sectors, affected_entity_types, geographic_scope,
            effective_date, modifies_law, deadline, convenios_colectivos,
            relevant_for_businesses, extraction_model
        ) VALUES (
            %(identificador)s, %(source)s, %(publication_date)s, %(section)s, %(department)s,
            %(title)s, %(full_text_url)s, %(full_text)s, %(ai_summary)s,
            %(affected_sectors)s, %(affected_entity_types)s, %(geographic_scope)s,
            %(effective_date)s, %(modifies_law)s, %(deadline)s, %(convenios_colectivos)s,
            %(relevant_for_businesses)s, %(extraction_model)s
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