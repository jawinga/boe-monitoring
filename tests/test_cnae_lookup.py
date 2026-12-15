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
