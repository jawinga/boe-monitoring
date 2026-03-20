"""Reusable query functions."""
from ingestion.models import RegulatoryItem
from psycopg import Connection


def upsert_regulatory_item(conn: Connection, item: RegulatoryItem) -> None:
    sql = """
        INSERT INTO regulatory_items (
            identificador, source, publication_date, section, department,
            title, full_text_url, full_text, ai_summary,
            affected_sectors, affected_entity_types, geographic_scope,
            effective_date, modifies_law, deadline, extraction_model
        ) VALUES (
            %(identificador)s, %(source)s, %(publication_date)s, %(section)s, %(department)s,
            %(title)s, %(full_text_url)s, %(full_text)s, %(ai_summary)s,
            %(affected_sectors)s, %(affected_entity_types)s, %(geographic_scope)s,
            %(effective_date)s, %(modifies_law)s, %(deadline)s, %(extraction_model)s
        )
        ON CONFLICT (identificador) DO UPDATE SET
            ai_summary            = EXCLUDED.ai_summary,
            affected_sectors      = EXCLUDED.affected_sectors,
            affected_entity_types = EXCLUDED.affected_entity_types,
            geographic_scope      = EXCLUDED.geographic_scope,
            effective_date        = EXCLUDED.effective_date,
            modifies_law          = EXCLUDED.modifies_law,
            deadline              = EXCLUDED.deadline,
            full_text             = EXCLUDED.full_text,
            extraction_model      = EXCLUDED.extraction_model
    """
    with conn.cursor() as cur:
        cur.execute(sql, item.model_dump())


def get_regulatory_items_by_date(conn: Connection, date: str) -> list[RegulatoryItem]:

    sql = """

            SELECT * FROM regulatory_items WHERE publication_date = %(date)s

            """
    with conn.cursor() as cur:
        cur.execute(sql,  {"date": date})  
        return cur.fetchall()                                                                                          


