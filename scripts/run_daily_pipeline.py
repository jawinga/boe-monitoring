"""Top-level script: runs ingestion then matching for a given date.

Usage:
    # Live run (hits BOE API and Claude API):
    python scripts/run_daily_pipeline.py --date 20260319

    # Fully mocked (no external API calls):
    MOCK_CLAUDE=1 python scripts/run_daily_pipeline.py --date 20260319 --mock
"""

import argparse
import os
import sys
from datetime import datetime

import structlog
from dotenv import load_dotenv

load_dotenv()

from lib.dates import normalize_date_arg  # noqa: E402

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ]
)

logger = structlog.get_logger(__name__)


def main() -> None:
    parser = argparse.ArgumentParser(description="BOE full daily pipeline (ingest + match)")
    parser.add_argument(
        "--date",
        default=datetime.today().strftime("%Y%m%d"),
        type=normalize_date_arg,
        help="Date, YYYYMMDD or YYYY-MM-DD (default: today)",
    )
    parser.add_argument(
        "--mock",
        action="store_true",
        help="Use fixture BOE data instead of live API (combine with MOCK_CLAUDE=1 for fully offline run)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-process items and matches that already exist (costs extra Claude calls)",
    )
    args = parser.parse_args()

    if args.mock and os.environ.get("MOCK_CLAUDE") != "1":
        logger.warning(
            "mock_boe_but_live_claude",
            hint="Set MOCK_CLAUDE=1 to also skip Claude API calls",
        )

    logger.info("pipeline_start", date=args.date, mock=args.mock)

    # --- Stage 1: Ingestion ---
    logger.info("stage_start", stage="ingestion")
    from ingestion.daily_run import run as ingest_run

    ingest_results = ingest_run(args.date, mock=args.mock, force=args.force)
    logger.info("stage_complete", stage="ingestion", items=len(ingest_results))

    # --- Stage 2: Matching ---
    logger.info("stage_start", stage="matching")
    from matching.daily_match import run as match_run

    match_stats = match_run(args.date, force=args.force)
    logger.info("stage_complete", stage="matching", **match_stats)

    # --- Stage 3: Ayudas (BDNS poll + deterministic matching, no LLM) ---
    ayudas_stats: dict | None = None
    if args.mock:
        logger.info("stage_skipped", stage="ayudas", reason="mock run")
    else:
        try:
            from ingestion.ayudas_run import run as ayudas_ingest
            from matching.daily_ayudas import run as ayudas_match

            logger.info("stage_start", stage="ayudas")
            ingest_stats = ayudas_ingest(args.date)
            ayudas_stats = {**ingest_stats, **ayudas_match()}
            logger.info("stage_complete", stage="ayudas", **ayudas_stats)
        except Exception as e:  # never let ayudas break the regulatory pipeline
            logger.error("stage_failed", stage="ayudas", error=str(e))

    # --- Summary ---
    print(f"\n{'='*60}")
    print(f"Pipeline complete for {args.date}")
    print(f"  [Ingestion]  {len(ingest_results)} regulatory items processed")
    print(
        f"  [Matching]   {match_stats['candidates']} candidates → "
        f"{match_stats['matches']} matches created"
    )
    if ayudas_stats:
        print(
            f"  [Ayudas]     {ayudas_stats['fetched']} convocatorias fetched → "
            f"{ayudas_stats['matches']} client matches "
            f"({ayudas_stats['extractos_missing']} BOE extracts missing in BDNS)"
        )
    if match_stats["failed"]:
        print(f"  [Warnings]   {match_stats['failed']} candidates failed (see logs)")
    print(f"{'='*60}\n")


if __name__ == "__main__":
    main()
