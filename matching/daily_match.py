"""Entry point for the daily matching pipeline."""

import argparse
from datetime import datetime

import structlog
from dotenv import load_dotenv

load_dotenv()

from db.connection import get_pool
from db.queries import (
    get_all_gestorías,
    get_clients_by_gestoria,
    get_regulatory_items_by_date,
    upsert_match,
)
from matching.action_generator import process_analysis_result
from matching.coarse_filter import coarse_filter
from matching.impact_analyzer import analyze_impact

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ]
)

logger = structlog.get_logger(__name__)


def run(date_str: str) -> dict:
    """
    Full matching pipeline for a given date (YYYYMMDD).

    For each regulatory item published on that date, runs coarse filtering and
    Claude impact analysis against every client in every gestoría, then persists
    confirmed matches to the database.

    Returns a stats dict with keys: items, candidates, matches, failed,
    input_tokens, output_tokens.
    """
    logger.info("matching_start", date=date_str)

    stats: dict = {
        "items": 0,
        "candidates": 0,
        "matches": 0,
        "failed": 0,
        "input_tokens": 0,
        "output_tokens": 0,
    }

    pool = get_pool()

    with pool.connection() as conn:
        items = get_regulatory_items_by_date(conn, date_str)
        gestorías = get_all_gestorías(conn)

        stats["items"] = len(items)
        logger.info("loaded_data", items=len(items), gestorías=len(gestorías))

        if not items:
            logger.warning("no_items_for_date", date=date_str)
            return stats

        for item in items:
            item_log = logger.bind(
                item_identificador=item.identificador,
                item_id=str(item.id),
            )

            for gestoria in gestorías:
                clients = get_clients_by_gestoria(conn, gestoria.id)
                if not clients:
                    continue

                candidates = coarse_filter(item, clients)
                stats["candidates"] += len(candidates)

                if not candidates:
                    continue

                client_by_id = {c.id: c for c in clients}

                for candidate in candidates:
                    client = client_by_id.get(candidate.client_id)
                    if client is None:
                        continue

                    cand_log = item_log.bind(
                        client_id=str(client.id),
                        client_name=client.name,
                        coarse_score=round(candidate.coarse_score, 3),
                    )

                    try:
                        analysis, usage = analyze_impact(candidate, item, client)
                        stats["input_tokens"] += usage.get("input_tokens", 0)
                        stats["output_tokens"] += usage.get("output_tokens", 0)

                        match, _action_item = process_analysis_result(
                            candidate, analysis, item, client, gestoria
                        )

                        if match is not None:
                            upsert_match(conn, match)
                            stats["matches"] += 1
                            cand_log.info(
                                "match_persisted",
                                priority=match.priority,
                                confidence=round(match.match_confidence, 3),
                            )
                        else:
                            cand_log.info("candidate_below_threshold")

                    except Exception as e:
                        cand_log.error("candidate_failed", error=str(e))
                        stats["failed"] += 1

    logger.info(
        "matching_complete",
        date=date_str,
        items=stats["items"],
        candidates=stats["candidates"],
        matches=stats["matches"],
        failed=stats["failed"],
        input_tokens=stats["input_tokens"],
        output_tokens=stats["output_tokens"],
    )
    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="BOE daily matching pipeline")
    parser.add_argument(
        "--date",
        default=datetime.today().strftime("%Y%m%d"),
        help="Date in YYYYMMDD format (default: today)",
    )
    args = parser.parse_args()

    stats = run(args.date)

    print(f"\n{'='*60}")
    print(f"Matching complete for {args.date}")
    print(f"  Items processed  : {stats['items']}")
    print(f"  Candidates       : {stats['candidates']}")
    print(f"  Matches created  : {stats['matches']}")
    print(f"  Failed           : {stats['failed']}")
    print(f"  Input tokens     : {stats['input_tokens']}")
    print(f"  Output tokens    : {stats['output_tokens']}")
    print(f"{'='*60}")


if __name__ == "__main__":
    main()
