"""Entry point for daily BOE ingestion pipeline."""

import argparse
import json
import os
from datetime import datetime
import structlog
from dotenv import load_dotenv

load_dotenv()
from db.connection import get_pool
from db.queries import get_existing_identificadores, upsert_regulatory_item
from ingestion.boe_client import fetch_sumario, fetch_item_xml, _parse_items
from ingestion.html_parser import parse_item_xml
from ingestion.extractor import extract_regulatory_item
from ingestion.models import BOEItem, BOESumario, RegulatoryItem
from lib.dates import normalize_date_arg

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ]
)

logger = structlog.get_logger(__name__)

_FIXTURE_DIR = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures")


def _load_mock_sumario(date_str: str) -> BOESumario:
    """Build a BOESumario from the fixture JSON without hitting the BOE API."""
    fixture_path = os.path.normpath(os.path.join(_FIXTURE_DIR, "sumario_sample.json"))
    with open(fixture_path, encoding="utf-8") as f:
        data = json.load(f)
    items = _parse_items(data, date_str)
    # Limit to first 3 items so mock runs complete quickly
    return BOESumario(fecha_publicacion=date_str, items=items[:3])


def _load_mock_xml() -> str:
    """Return the disposicion fixture XML (used for every item in mock mode)."""
    xml_path = os.path.normpath(os.path.join(_FIXTURE_DIR, "disposicion_sample.xml"))
    with open(xml_path, encoding="utf-8") as f:
        return f.read()


def run(date_str: str, mock: bool = False, force: bool = False) -> list[RegulatoryItem]:
    """
    Full ingestion pipeline for a given date (YYYYMMDD or YYYY-MM-DD).
    Returns list of RegulatoryItems that were saved to the database.

    Each item is committed on its own: one failing item never rolls back
    the others. Items already in the database are skipped (no second Claude
    call) unless force=True.
    """
    date_str = normalize_date_arg(date_str)
    pub_date = datetime.strptime(date_str, "%Y%m%d").date()
    logger.info("ingestion_start", date=date_str, mock=mock, force=force)

    if mock:
        sumario = _load_mock_sumario(date_str)
    else:
        sumario = fetch_sumario(date_str)
    logger.info("items_to_process", count=len(sumario.items))

    results: list[RegulatoryItem] = []
    skipped_existing = 0
    failed = 0
    total_input_tokens = 0
    total_output_tokens = 0

    if not sumario.items:
        logger.info("ingestion_complete", date=date_str, processed=0, failed=0, skipped=0)
        return results

    pool = get_pool()

    with pool.connection() as conn:
        existing: set[str] = set()
        if not force:
            existing = get_existing_identificadores(
                conn, [item.identificador for item in sumario.items]
            )
            conn.commit()  # end the read transaction; each item commits on its own

        for i, item in enumerate(sumario.items, 1):
            log = logger.bind(item=i, total=len(sumario.items), identificador=item.identificador)

            if item.identificador in existing:
                skipped_existing += 1
                log.info("already_ingested_skipped")
                continue

            try:
                # 1. Fetch full XML (or use fixture in mock mode)
                xml_text = _load_mock_xml() if mock else fetch_item_xml(item.identificador)

                # 2. Parse clean text + metadata
                clean_text, metadata = parse_item_xml(xml_text)

                if not clean_text.strip():
                    log.warning("empty_text_skipped")
                    continue

                # 3. Claude extraction
                extraction, usage = extract_regulatory_item(clean_text, metadata)
                total_input_tokens += usage.get("input_tokens", 0)
                total_output_tokens += usage.get("output_tokens", 0)

                # 4. Build RegulatoryItem
                reg_item = RegulatoryItem(
                    source="BOE",
                    publication_date=pub_date,
                    section=item.seccion_codigo,
                    department=item.departamento,
                    title=item.titulo,
                    full_text_url=item.url_xml or item.url_html,
                    full_text=clean_text,
                    identificador=item.identificador,
                    ai_summary=extraction.summary,
                    affected_sectors=extraction.affected_sectors,
                    affected_entity_types=extraction.affected_entity_types,
                    geographic_scope=extraction.geographic_scope,
                    effective_date=extraction.effective_date,
                    modifies_law=extraction.modifies_law,
                    deadline=extraction.deadline,
                    convenios_colectivos=extraction.convenios_colectivos,
                    relevant_for_businesses=extraction.relevant_for_businesses,
                    is_subvencion=any(
                        "subvenci" in tag.lower() for tag in extraction.relevance_tags
                    ),
                    extraction_model=usage.get("model", ""),
                )

                # 5. Save and commit this item on its own
                try:
                    upsert_regulatory_item(conn, reg_item)
                    conn.commit()
                except Exception:
                    conn.rollback()  # keep the connection usable for the next item
                    raise

                results.append(reg_item)
                log.info("item_processed", summary=extraction.summary[:80])

            except Exception as e:
                failed += 1
                log.error("item_failed", error=str(e))
                continue

    logger.info(
        "ingestion_complete",
        date=date_str,
        processed=len(results),
        skipped=skipped_existing,
        failed=failed,
        input_tokens=total_input_tokens,
        output_tokens=total_output_tokens,
    )
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="BOE daily ingestion")
    parser.add_argument(
        "--date",
        default=datetime.today().strftime("%Y%m%d"),
        type=normalize_date_arg,
        help="Date to ingest, YYYYMMDD or YYYY-MM-DD (default: today)",
    )
    parser.add_argument(
        "--output",
        choices=["print", "json"],
        default="print",
        help="Output format",
    )
    parser.add_argument(
        "--mock",
        action="store_true",
        help="Use fixture data instead of live BOE API",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-extract items that are already in the database",
    )
    args = parser.parse_args()

    results = run(args.date, mock=args.mock, force=args.force)

    if args.output == "json":
        print(json.dumps([r.model_dump(mode="json") for r in results], ensure_ascii=False, indent=2))
    else:
        print(f"\n{'='*60}")
        print(f"Ingestion complete: {len(results)} items processed for {args.date}")
        print(f"{'='*60}")
        for r in results:
            print(f"\n[{r.section}] {r.identificador}")
            print(f"  Title   : {r.title[:80]}...")
            print(f"  Summary : {r.ai_summary[:120]}...")
            print(f"  Sectors : {r.affected_sectors}")
            print(f"  Scope   : {r.geographic_scope}")
            if r.deadline:
                print(f"  Deadline: {r.deadline}")


if __name__ == "__main__":
    main()
