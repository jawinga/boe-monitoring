"""Tests for matching.cnae_lookup — these load the REAL CNAE-2025 table."""

from matching.cnae_lookup import get_all_labels, get_label


def test_real_cnae_table_loads():
    """Regression for issue #6: the CNAE XML must parse with installed deps."""
    assert get_label("56") is not None
    assert get_label("I") == "Hostelería"


def test_known_code_returns_full_chain():
    labels = get_all_labels("47.11")
    assert len(labels) >= 3
    assert labels[-1]  # ends at the sección label


# ── Code formats ──────────────────────────────────────────────────────────────

import pytest  # noqa: E402

from matching.cnae_lookup import _normalize_code, resolve_code  # noqa: E402


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("5610", "56.10"),
        ("561", "56.1"),
        ("56", "56"),
        ("56.10", "56.10"),
        (" 4711 ", "47.11"),
        ("i", "I"),
    ],
)
def test_normalize_code_formats(raw, expected):
    assert _normalize_code(raw) == expected


def test_three_digit_code_is_recognised():
    assert get_all_labels("561")  # grupo 56.1


# ── CNAE-2009 fallback (issue #7) ─────────────────────────────────────────────

# Every code used in scripts/seed_test_clients.py. Before the fix, 4120, 4110,
# 5610 and 4719 returned [] because they don't exist in CNAE-2025.
SEED_CODES = [
    "4120", "4110", "5610", "0111", "0112", "0113", "4773", "4941", "4942",
    "8621", "8623", "8559", "8560", "5510", "5590", "4321", "4711", "4719", "4761",
]


@pytest.mark.parametrize("code", SEED_CODES)
def test_every_seeded_client_code_resolves(code):
    """Regression: no seeded client may silently lose its sector signal."""
    assert get_all_labels(code), f"CNAE {code} returned no labels"


def test_cnae_2009_restaurants_fall_back_to_parent():
    # 56.10 (CNAE-2009 'Restaurantes') doesn't exist in CNAE-2025
    assert get_label("56.10") is None
    resolved = resolve_code("5610")
    assert resolved in {"56.1", "56"}
    labels = get_all_labels("5610")
    assert "Hostelería" in labels


def test_existing_code_is_not_rewritten():
    assert resolve_code("4711") == "47.11"


def test_unknown_code_returns_empty():
    assert resolve_code("0000") is None
    assert get_all_labels("0000") == []
    assert get_all_labels("") == []
