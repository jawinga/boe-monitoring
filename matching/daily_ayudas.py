"""Run the deterministic ayudas filter over every open convocatoria.

    python -m matching.daily_ayudas

Idempotent and cheap (no LLM): all open calls are re-evaluated each run so new
clients and profile edits are picked up. Team-owned fields on existing
aid_matches (status, assignee, snooze, feedback) are never touched.
"""

from datetime import date

import structlog
from dotenv import load_dotenv

load_dotenv()

from db.connection import get_pool
from db.queries import (
    delete_stale_aid_matches,
    get_all_gestorías,
    get_clients_by_gestoria,
    get_open_convocatorias,
    upsert_aid_match,
)
from matching.ayudas_filter import ayudas_filter

logger = structlog.get_logger(__name__)


def run(today: date | None = None) -> dict:
    today = today or date.today()
    stats = {"convocatorias": 0, "matches": 0, "removed_stale": 0, "failed": 0}
    keep: set[tuple[str, object]] = set()

    with get_pool().connection() as conn:
        convs = get_open_convocatorias(conn, today)
        clients = [
            c for g in get_all_gestorías(conn) for c in get_clients_by_gestoria(conn, g.id)
        ]
        conn.commit()
        stats["convocatorias"] = len(convs)

        for conv in convs:
            for _client, match in ayudas_filter(conv, clients, today):
                try:
                    upsert_aid_match(conn, match)
                    conn.commit()
                    keep.add((match.convocatoria_id, match.client_id))
                    stats["matches"] += 1
                except Exception as e:
                    conn.rollback()
                    stats["failed"] += 1
                    logger.error("aid_match_failed", codigo=conv.codigo_bdns, error=str(e))

        if stats["failed"] == 0:
            stats["removed_stale"] = delete_stale_aid_matches(conn, keep)
            conn.commit()

    logger.info("ayudas_matching_complete", **stats)
    return stats


if __name__ == "__main__":
    print(run())
