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


_DATE_FORMATS = ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y%m%d", "%Y/%m/%d")


def parse_flexible_date(value: object) -> "date | None":
    """Parse a date from an LLM answer, accepting the formats it tends to use.

    Returns None for null-like values. Raises ValueError for anything that
    looks like a date but can't be parsed, so the caller (a Pydantic
    validator) surfaces it instead of silently dropping it.
    """
    from datetime import date as _date

    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, _date):
        return value
    text = str(value).strip()
    if not text or text.lower() in {"null", "none", "n/a", "desconocida", "sin fecha"}:
        return None
    text = text.split("T", 1)[0]  # tolerate full ISO datetimes
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Unrecognised date '{value}': expected YYYY-MM-DD")
