"""Small date helpers shared by the CLI entry points."""

from datetime import datetime


def normalize_date_arg(value: str) -> str:
    """Accept 'YYYYMMDD' or 'YYYY-MM-DD' and return 'YYYYMMDD'.

    Raises ValueError with a clear message for anything else.
    """
    value = value.strip()
    for fmt in ("%Y%m%d", "%Y-%m-%d"):
        try:
            return datetime.strptime(value, fmt).strftime("%Y%m%d")
        except ValueError:
            continue
    raise ValueError(f"Invalid date '{value}': use YYYYMMDD or YYYY-MM-DD")
