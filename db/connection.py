"""PostgreSQL connection (asyncpg or psycopg)."""

import os

from psycopg.conninfo import make_conninfo
from psycopg_pool import ConnectionPool


def get_conninfo() -> str:
    """Return the libpq connection string for the pipeline.

    ``DATABASE_URL`` takes precedence (hosted setup, SSL enforced unless the URL
    sets ``sslmode``). When it is not set, the connection is built from the
    ``POSTGRES_*`` parts (local Docker); SSL is then off unless
    ``POSTGRES_SSLMODE`` says otherwise, since the local container has no TLS.
    """
    url: str | None = os.environ.get("DATABASE_URL")
    if url:
        # Enforce SSL for production connections (Supabase/Hetzner).
        # Append sslmode=require if not already present in the URL.
        if "sslmode=" not in url:
            separator = "&" if "?" in url else "?"
            url = f"{url}{separator}sslmode=require"
        return url

    password = os.environ.get("POSTGRES_PASSWORD")
    if not password:
        raise ValueError(
            "Neither DATABASE_URL nor POSTGRES_PASSWORD (POSTGRES_* parts) is set"
        )
    return make_conninfo(
        host=os.environ.get("POSTGRES_HOST") or "localhost",
        port=os.environ.get("POSTGRES_PORT") or "5432",
        user=os.environ.get("POSTGRES_USER") or "boe",
        password=password,
        dbname=os.environ.get("POSTGRES_DB") or "boe_monitor",
        sslmode=os.environ.get("POSTGRES_SSLMODE") or "disable",
    )


def get_pool() -> ConnectionPool:
    return ConnectionPool(
        get_conninfo(),
        min_size=1,
        max_size=10,
        max_idle=300,  # close idle connections after 5 minutes
    )
