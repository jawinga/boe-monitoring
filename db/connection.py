"""PostgreSQL connection (asyncpg or psycopg)."""

import os
from psycopg_pool import ConnectionPool


def get_pool() -> ConnectionPool:
    url: str | None = os.environ.get("DATABASE_URL")
    if url is None:
        raise ValueError("DATABASE_URL environment variable is not set")

    # Enforce SSL for production connections (Supabase/Hetzner).
    # Append sslmode=require if not already present in the URL.
    if "sslmode=" not in url:
        separator = "&" if "?" in url else "?"
        url = f"{url}{separator}sslmode=require"

    return ConnectionPool(
        url,
        min_size=1,
        max_size=10,
        max_idle=300,  # close idle connections after 5 minutes
    )


