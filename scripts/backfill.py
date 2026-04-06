"""Process historical BOE dates."""

import argparse
import time
from datetime import datetime, timedelta

import structlog
from dotenv import load_dotenv

load_dotenv()

from ingestion.daily_run import run  # noqa: E402

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ]
)

logger = structlog.get_logger(__name__)

# BOE does not publish on Sundays
_SKIP_WEEKDAYS = {6}  # 6 = Sunday


def _date_range(start: datetime, end: datetime):
    """Yield dates from start to end inclusive, skipping Sundays."""
    current = start
    while current <= end:
        if current.weekday() not in _SKIP_WEEKDAYS:
            yield current
        current += timedelta(days=1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Backfill historical BOE dates")
    parser.add_argument("--from", dest="from_date", required=True, help="Start date YYYY-MM-DD")
    parser.add_argument("--to", dest="to_date", required=True, help="End date YYYY-MM-DD")
    parser.add_argument("--delay", type=float, default=2.0, help="Seconds between dates (default: 2)")
    parser.add_argument("--mock", action="store_true", help="Use fixture data instead of live API")
    args = parser.parse_args()

    start = datetime.strptime(args.from_date, "%Y-%m-%d")
    end = datetime.strptime(args.to_date, "%Y-%m-%d")

    dates = list(_date_range(start, end))
    logger.info("backfill_start", from_date=args.from_date, to_date=args.to_date, total_dates=len(dates))

    succeeded = 0
    failed = 0

    for i, dt in enumerate(dates, 1):
        date_str = dt.strftime("%Y%m%d")
        log = logger.bind(date=date_str, progress=f"{i}/{len(dates)}")

        try:
            results = run(date_str, mock=args.mock)
            log.info("date_done", items=len(results))
            succeeded += 1
        except Exception as e:
            log.error("date_failed", error=str(e))
            failed += 1

        if i < len(dates):
            time.sleep(args.delay)

    logger.info("backfill_complete", succeeded=succeeded, failed=failed)


if __name__ == "__main__":
    main()
