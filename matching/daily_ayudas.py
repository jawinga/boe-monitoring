"""Run the deterministic ayudas filter over every open convocatoria.

    python -m matching.daily_ayudas

Idempotent and cheap (no LLM): all open calls are re-evaluated each run so new
clients and profile edits are picked up. Team-owned fields on existing
aid_matches (status, assignee, snooze, feedback) are never touched.
"""

import argparse
import os
from datetime import date

import structlog
from dotenv import load_dotenv

load_dotenv()

from db.connection import get_pool
from db.queries import (
    delete_stale_aid_matches,
    get_all_gestorías,
    get_clients_by_gestoria,
    get_convocatoria_requirements,
    get_open_convocatorias,
    upsert_aid_match,
)
from matching.ayudas_filter import apply_verdict, ayudas_filter
from matching.models import AidMatch, VerifierVerdict

logger = structlog.get_logger(__name__)


def _load_verifier():
    """The optional LLM verifier, or None if the module or API key is missing."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return None
    try:
        from matching.aid_verifier import verify_match
    except ImportError:
        return None
    return verify_match


def _verify(verify_match, conv, client, match: AidMatch, requirements) -> AidMatch:
    """Audit a would-be-compatible match. The verifier can only downgrade; if it
    fails we cannot confirm, so the match drops to por_verificar."""
    if match.tier != "compatible":
        return match
    try:
        verdict: VerifierVerdict = verify_match(conv, client, match, requirements)
    except Exception as e:  # network, validation... never block the run
        logger.error("aid_verify_failed", codigo=conv.codigo_bdns, error=str(e))
        return match.model_copy(update={"tier": "por_verificar"})
    return apply_verdict(match, verdict)


def run(today: date | None = None, verify: bool = False) -> dict:
    today = today or date.today()
    stats = {"convocatorias": 0, "matches": 0, "removed_stale": 0, "failed": 0}
    verify_match = _load_verifier() if verify else None
    if verify and verify_match is None:
        logger.warning("aid_verifier_unavailable")
    keep: set[tuple[str, object]] = set()

    with get_pool().connection() as conn:
        convs = get_open_convocatorias(conn, today)
        clients = [
            c for g in get_all_gestorías(conn) for c in get_clients_by_gestoria(conn, g.id)
        ]
        conn.commit()
        reqs = get_convocatoria_requirements(conn, [c.codigo_bdns for c in convs])
        conn.commit()
        stats["convocatorias"] = len(convs)

        for conv in convs:
            requirements = reqs.get(conv.codigo_bdns)
            for client, match in ayudas_filter(conv, clients, today, requirements=requirements):
                try:
                    if verify_match is not None:
                        match = _verify(verify_match, conv, client, match, requirements)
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
    parser = argparse.ArgumentParser(description="Deterministic ayudas matching")
    parser.add_argument(
        "--verify", action=argparse.BooleanOptionalAction, default=False,
        help="audit compatible matches with the LLM verifier (needs ANTHROPIC_API_KEY)",
    )
    print(run(verify=parser.parse_args().verify))
