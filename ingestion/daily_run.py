"""Entry point for daily BOE ingestion pipeline."""

import argparse
import json
from datetime import datetime
import structlog
from db.connection import get_pool
from db.queries import upsert_regulatory_item
from ingestion.boe_client import fetch_sumario, fetch_item_xml
from ingestion.html_parser import parse_item_xml
from ingestion.extractor import extract_regulatory_item
from ingestion.models import RegulatoryItem

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.dev.ConsoleRenderer(),
    ]
)

logger = structlog.get_logger(__name__)


def run(date_str: str) -> list[RegulatoryItem]:
    """
    Full ingestion pipeline for a given date (YYYYMMDD).
    Returns list of processed RegulatoryItems.
    """
    logger.info("ingestion_start", date=date_str)

    sumario = fetch_sumario(date_str)
    logger.info("items_to_process", count=len(sumario.items))

    results: list[RegulatoryItem] = []
    total_input_tokens = 0
    total_output_tokens = 0

    pool = get_pool()

    with pool.connection() as conn:
        for i, item in enumerate(sumario.items, 1):
            log = logger.bind(item=i, total=len(sumario.items), identificador=item.identificador)

            try:
                # 1. Fetch full XML
                xml_text = fetch_item_xml(item.identificador)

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
                pub_date = datetime.strptime(date_str, "%Y%m%d").date()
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
                    extraction_model=usage.get("model", ""),
                )
                results.append(reg_item)
                log.info("item_processed", summary=extraction.summary[:80])
                upsert_regulatory_item(conn, reg_item)

            except Exception as e:
                log.error("item_failed", error=str(e))
                continue

    logger.info(
        "ingestion_complete",
        date=date_str,
        processed=len(results),
        failed=len(sumario.items) - len(results),
        input_tokens=total_input_tokens,
        output_tokens=total_output_tokens,
    )
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="BOE daily ingestion")
    parser.add_argument(
        "--date",
        default=datetime.today().strftime("%Y%m%d"),
        help="Date to ingest in YYYYMMDD format (default: today)",
    )
    parser.add_argument(
        "--output",
        choices=["print", "json"],
        default="print",
        help="Output format",
    )
    args = parser.parse_args()

    results = run(args.date)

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
