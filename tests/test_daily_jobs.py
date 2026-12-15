"""Tests for transaction handling and idempotency in the daily jobs (issue #9).

No real database: a FakeConnection records commit/rollback calls, and the
query functions are patched. No real Claude or BOE calls either.
"""

import uuid
from contextlib import contextmanager
from datetime import date
from unittest.mock import MagicMock, patch

import pytest

from db.models import Client, Gestoria
from ingestion.models import BOEItem, BOESumario, ExtractionResult, RegulatoryItem
from lib.dates import normalize_date_arg
from matching.models import ImpactAnalysisResult, MatchCandidate


class FakeConnection:
    def __init__(self):
        self.commits = 0
        self.rollbacks = 0

    def commit(self):
        self.commits += 1

    def rollback(self):
        self.rollbacks += 1


def _fake_pool(conn: FakeConnection):
    pool = MagicMock()

    @contextmanager
    def connection():
        yield conn

    pool.connection = connection
    return pool


# ── Date argument ─────────────────────────────────────────────────────────────

@pytest.mark.parametrize("raw", ["20260319", "2026-03-19", " 2026-03-19 "])
def test_normalize_date_arg_accepts_both_formats(raw):
    assert normalize_date_arg(raw) == "20260319"


@pytest.mark.parametrize("raw", ["19/03/2026", "2026-13-01", "hoy", ""])
def test_normalize_date_arg_rejects_garbage(raw):
    with pytest.raises(ValueError):
        normalize_date_arg(raw)


# ── Ingestion (ingestion/daily_run.py) ────────────────────────────────────────

def _boe_items(*ids: str) -> BOESumario:
    return BOESumario(
        fecha_publicacion="20260319",
        items=[BOEItem(identificador=i, titulo=f"Título {i}", seccion_codigo="1") for i in ids],
    )


_EXTRACTION = ExtractionResult(summary="Resumen de prueba.")
_USAGE = {"input_tokens": 10, "output_tokens": 5, "model": "test"}


@contextmanager
def _ingestion_patches(sumario, existing=frozenset(), upsert_side_effect=None):
    conn = FakeConnection()
    with patch("ingestion.daily_run.get_pool", return_value=_fake_pool(conn)), \
         patch("ingestion.daily_run.fetch_sumario", return_value=sumario), \
         patch("ingestion.daily_run.fetch_item_xml", return_value="<xml/>"), \
         patch("ingestion.daily_run.parse_item_xml", return_value=("Texto.", {})), \
         patch("ingestion.daily_run.extract_regulatory_item",
               return_value=(_EXTRACTION, _USAGE)) as extract, \
         patch("ingestion.daily_run.get_existing_identificadores",
               return_value=set(existing)), \
         patch("ingestion.daily_run.upsert_regulatory_item",
               side_effect=upsert_side_effect) as upsert:
        yield conn, extract, upsert


def test_ingestion_one_failed_save_does_not_lose_the_others():
    """Regression: a single DB error used to poison the shared transaction."""
    from ingestion.daily_run import run

    def upsert(conn, item):
        if item.identificador == "BOE-A-2":
            raise RuntimeError("constraint violated")

    with _ingestion_patches(_boe_items("BOE-A-1", "BOE-A-2", "BOE-A-3"),
                            upsert_side_effect=upsert) as (conn, _, _):
        results = run("20260319")

    assert [r.identificador for r in results] == ["BOE-A-1", "BOE-A-3"]
    assert conn.rollbacks == 1
    # one commit for the initial read + one per saved item
    assert conn.commits == 1 + 2


def test_ingestion_failed_save_is_not_counted_as_processed():
    from ingestion.daily_run import run

    with _ingestion_patches(_boe_items("BOE-A-1"),
                            upsert_side_effect=RuntimeError("db down")) as _:
        results = run("20260319")

    assert results == []


def test_ingestion_skips_items_already_in_db():
    """Regression: re-running a date paid Claude again for every item."""
    from ingestion.daily_run import run

    with _ingestion_patches(_boe_items("BOE-A-1", "BOE-A-2"),
                            existing={"BOE-A-1"}) as (_, extract, upsert):
        results = run("20260319")

    assert extract.call_count == 1
    assert [r.identificador for r in results] == ["BOE-A-2"]
    assert upsert.call_count == 1


def test_ingestion_force_reprocesses_existing_items():
    from ingestion.daily_run import run

    with _ingestion_patches(_boe_items("BOE-A-1"), existing={"BOE-A-1"}) as (_, extract, _):
        run("20260319", force=True)

    assert extract.call_count == 1


def test_ingestion_accepts_dashed_date():
    from ingestion.daily_run import run

    with _ingestion_patches(_boe_items("BOE-A-1")) as _:
        results = run("2026-03-19")

    assert results[0].publication_date == date(2026, 3, 19)


def test_ingestion_empty_day_does_not_open_db():
    from ingestion.daily_run import run

    with patch("ingestion.daily_run.fetch_sumario", return_value=_boe_items()), \
         patch("ingestion.daily_run.get_pool") as get_pool:
        assert run("20261225") == []

    get_pool.assert_not_called()


# ── Matching (matching/daily_match.py) ────────────────────────────────────────

_GESTORIA = Gestoria(id=uuid.uuid4(), name="Gestoría Test", contact_email="a@b.es")


def _clients(n: int) -> list[Client]:
    return [
        Client(id=uuid.uuid4(), gestoria_id=_GESTORIA.id, cif=f"B{i:08d}", name=f"Cliente {i}")
        for i in range(n)
    ]


def _reg_item() -> RegulatoryItem:
    return RegulatoryItem(
        id=uuid.uuid4(), publication_date=date(2026, 3, 19), section="1",
        department="Ministerio", title="Orden", identificador="BOE-A-1",
    )


_AFFECTED = ImpactAnalysisResult(is_affected=True, confidence=0.9, priority="media",
                                 required_action="Revisar", impact_summary="Afecta.")


@contextmanager
def _matching_patches(item, clients, already_matched=frozenset(), upsert_side_effect=None):
    conn = FakeConnection()
    candidates = [MatchCandidate(regulatory_item_id=item.id, client_id=c.id, coarse_score=0.6)
                  for c in clients]
    with patch("matching.daily_match.get_pool", return_value=_fake_pool(conn)), \
         patch("matching.daily_match.get_regulatory_items_by_date", return_value=[item]), \
         patch("matching.daily_match.get_all_gestorías", return_value=[_GESTORIA]), \
         patch("matching.daily_match.get_clients_by_gestoria", return_value=clients), \
         patch("matching.daily_match.get_matched_client_ids", return_value=set(already_matched)), \
         patch("matching.daily_match.coarse_filter", return_value=candidates), \
         patch("matching.daily_match.analyze_impact", return_value=(_AFFECTED, _USAGE)) as analyze, \
         patch("matching.daily_match.upsert_match", side_effect=upsert_side_effect) as upsert:
        yield conn, analyze, upsert


def test_matching_one_failed_save_does_not_lose_the_others():
    from matching.daily_match import run

    clients = _clients(3)
    bad_id = clients[1].id

    def upsert(conn, match):
        if match.client_id == bad_id:
            raise RuntimeError("fk violation")

    with _matching_patches(_reg_item(), clients, upsert_side_effect=upsert) as (conn, _, _):
        stats = run("20260319")

    assert stats["matches"] == 2
    assert stats["failed"] == 1
    assert conn.rollbacks == 1


def test_matching_skips_pairs_that_already_have_a_match():
    """Regression: re-running matching paid Claude again for every pair."""
    from matching.daily_match import run

    clients = _clients(3)
    with _matching_patches(_reg_item(), clients,
                           already_matched={clients[0].id, clients[2].id}) as (_, analyze, _):
        stats = run("20260319")

    assert analyze.call_count == 1
    assert stats["skipped_existing"] == 2
    assert stats["matches"] == 1


def test_matching_force_reanalyses_existing_pairs():
    from matching.daily_match import run

    clients = _clients(2)
    with _matching_patches(_reg_item(), clients,
                           already_matched={c.id for c in clients}) as (_, analyze, _):
        run("20260319", force=True)

    assert analyze.call_count == 2


# ── upsert_match must not reset team-owned fields ─────────────────────────────

def _captured_upsert_sql() -> str:
    from db.queries import upsert_match
    from matching.models import Match

    conn = MagicMock()
    cursor = conn.cursor.return_value.__enter__.return_value
    upsert_match(conn, Match(regulatory_item_id=uuid.uuid4(), client_id=uuid.uuid4(),
                             gestoria_id=uuid.uuid4(), match_confidence=0.5))
    return cursor.execute.call_args[0][0]


@pytest.mark.parametrize("team_field", ["status", "assigned_to", "gestoria_feedback"])
def test_upsert_match_keeps_team_owned_fields_on_conflict(team_field):
    """Regression: a re-run reset 'completada' matches back to 'pendiente'."""
    sql = _captured_upsert_sql()
    update_clause = sql.split("DO UPDATE SET", 1)[1]

    assert f"{team_field} " not in update_clause.split("--")[0]
    assert f"EXCLUDED.{team_field}" not in update_clause


def test_upsert_match_still_refreshes_ai_fields():
    update_clause = _captured_upsert_sql().split("DO UPDATE SET", 1)[1]
    for field in ["impact_summary", "required_action", "deadline", "priority"]:
        assert f"EXCLUDED.{field}" in update_clause
