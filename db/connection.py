"""PostgreSQL connection (asyncpg or psycopg)."""

import os
from psycopg_pool import ConnectionPool                                                                                  


def get_pool():
    url: str | None = os.environ.get("DATABASE_URL")
    if url is None:
        raise ValueError("Unable to connect to DB")
    return ConnectionPool(url, min_size=1)


