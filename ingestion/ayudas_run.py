"""Daily BDNS poll + BOE V-B extract join.

    python -m ingestion.ayudas_run --date 2026-12-15
    python -m ingestion.ayudas_run --from 2026-09-17 --to 2026-12-15   # 90-day backfill

Flow: poll BDNS by fechaRecepcion → store convocatorias → read the BOE V-B
sumario for the same dates, extract BDNS(Identif.):NNN from each extract →
link boe_cve/legal publication date → flag extracts whose BDNS code is missing.
"""

import argparse
from datetime import date, datetime, timedelta

import structlog
from dotenv import load_dotenv

load_dotenv()

from db.connection import get_pool
from db.queries import (
    get_existing_convocatoria_codes,
    get_missing_bdns_extractos,
    link_extractos_to_convocatorias,
    upsert_boe_extracto,
    upsert_convocatoria,
)
from ingestion.bdns_client import (
    extract_bdns_code,
    fetch_convocatoria_raw,
    fetch_convocatorias_between,
    parse_convocatoria,
)
from ingestion.boe_client import EXTRACT_SECTIONS, fetch_item_xml, fetch_sumario
from ingestion.html_parser import parse_item_xml
from ingestion.models import BOEExtracto
from lib.dates import normalize_date_arg

logger = structlog.get_logger(__name__)


def _is_extracto(titulo: str) -> bool:
    return titulo.lower().lstrip().startswith("extracto")


def collect_boe_extractos(date_str: str) -> list[BOEExtracto]:
    """BOE V-B extracts of one day, each with its BDNS join key."""
    sumario = fetch_sumario(date_str, sections=EXTRACT_SECTIONS)
    pub = datetime.strptime(date_str, "%Y%m%d").date()
    out: list[BOEExtracto] = []
    for item in sumario.items:
        if not _is_extracto(item.titulo):
            continue
        try:
            clean_text, _ = parse_item_xml(fetch_item_xml(item.identificador))
        except Exception as e:
            logger.error("extracto_fetch_failed", identificador=item.identificador, error=str(e))
            continue
        code = extract_bdns_code(clean_text)
        if code is None:
            # Not every "Extracto" is a subvención call; those carry no code.
            logger.info("extracto_without_bdns_code", identificador=item.identificador)
            continue
        out.append(BOEExtracto(
            identificador=item.identificador,
            codigo_bdns=code,
            titulo=item.titulo,
            departamento=item.departamento,
            publication_date=pub,
            url=item.url_html or f"https://www.boe.es/diario_boe/txt.php?id={item.identificador}",
        ))
    return out


def run_range(desde: date, hasta: date, skip_existing: bool = False) -> dict:
    """Ingest BDNS convocatorias received in [desde, hasta] and the BOE V-B
    extracts published in the same window."""
    stats: dict = {"extractos": 0, "extractos_missing": 0, "linked": 0}
    pool = get_pool()
    totals = {"listed": 0, "fetched": 0, "skipped_existing": 0, "skipped_nominativa": 0,
              "not_found": 0, "failed": 0}

    def existing_lookup(codes: list[str]) -> set[str]:
        if not skip_existing:
            return set()  # re-fetch by default: BDNS corrects records after publication
        with pool.connection() as c:
            return get_existing_convocatoria_codes(c, codes)

    with pool.connection() as conn:
        # 1. BDNS poll, one fechaRecepcion day at a time to keep memory flat on
        # a 90-day backfill.
        day = desde
        while day <= hasta:
            convs, poll_stats = fetch_convocatorias_between(day, day, existing_lookup)
            for key, value in poll_stats.items():
                totals[key] += value
            for conv in convs:
                try:
                    upsert_convocatoria(conn, conv)
                    conn.commit()
                except Exception as e:
                    conn.rollback()
                    totals["failed"] += 1
                    logger.error(
                        "convocatoria_upsert_failed", codigo=conv.codigo_bdns, error=str(e)
                    )
            day += timedelta(days=1)
        stats.update(totals)

        # 2. BOE V-B extracts; the BDNS code is the join key.
        day = desde
        while day <= hasta:
            if day.weekday() != 6:  # BOE does not publish on Sundays
                try:
                    for extracto in collect_boe_extractos(day.strftime("%Y%m%d")):
                        upsert_boe_extracto(conn, extracto)
                        stats["extractos"] += 1
                        # An extract whose call BDNS did not list by fechaRecepcion
                        # (received earlier) is fetched directly so the join holds.
                        _ensure_convocatoria(conn, extracto)
                    conn.commit()
                except Exception as e:
                    conn.rollback()
                    logger.error("boe_extractos_day_failed", day=str(day), error=str(e))
            day += timedelta(days=1)

        stats["linked"] = link_extractos_to_convocatorias(conn)
        conn.commit()

        # 3. Completeness cross-check
        missing = get_missing_bdns_extractos(conn, desde, hasta)
        conn.commit()
    stats["extractos_missing"] = len(missing)
    for row in missing:
        logger.warning(
            "boe_extracto_missing_in_bdns",
            identificador=row["identificador"],
            codigo_bdns=row["codigo_bdns"],
        )
    logger.info("ayudas_ingestion_complete", **stats)
    return stats


def _ensure_convocatoria(conn, extracto: BOEExtracto) -> None:
    if not extracto.codigo_bdns:
        return
    if get_existing_convocatoria_codes(conn, [extracto.codigo_bdns]):
        return
    raw = fetch_convocatoria_raw(extracto.codigo_bdns)
    if raw is None:
        return  # stays flagged as missing by the cross-check
    upsert_convocatoria(conn, parse_convocatoria(raw))


def run(date_str: str) -> dict:
    day = datetime.strptime(normalize_date_arg(date_str), "%Y%m%d").date()
    return run_range(day, day)


def main() -> None:
    parser = argparse.ArgumentParser(description="BDNS convocatorias ingestion")
    parser.add_argument("--date", type=normalize_date_arg, help="Single day (fechaRecepcion)")
    parser.add_argument("--from", dest="desde", type=normalize_date_arg)
    parser.add_argument("--to", dest="hasta", type=normalize_date_arg)
    parser.add_argument("--skip-existing", action="store_true", help="Do not overwrite stored rows")
    args = parser.parse_args()

    if args.desde and args.hasta:
        desde = datetime.strptime(args.desde, "%Y%m%d").date()
        hasta = datetime.strptime(args.hasta, "%Y%m%d").date()
        stats = run_range(desde, hasta, skip_existing=args.skip_existing)
    else:
        stats = run(args.date or date.today().strftime("%Y%m%d"))
    print(stats)


if __name__ == "__main__":
    main()
