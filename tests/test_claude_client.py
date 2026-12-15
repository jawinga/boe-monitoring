"""Tests for lib/claude_client.py (issue #11).

A FakeAnthropic replaces the SDK client, so no real API calls are made.
Each scripted step is either a reply (text + stop_reason) or an exception.
"""

from types import SimpleNamespace
from unittest.mock import patch

import anthropic
import httpx
import pytest
from pydantic import BaseModel

import lib.claude_client as cc


# ── Fakes ─────────────────────────────────────────────────────────────────────

def _reply(text: str, stop_reason: str = "end_turn", in_tok: int = 100, out_tok: int = 20):
    return SimpleNamespace(
        content=[SimpleNamespace(type="text", text=text)],
        usage=SimpleNamespace(input_tokens=in_tok, output_tokens=out_tok),
        stop_reason=stop_reason,
    )


def _status_error(cls, code: int):
    request = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    response = httpx.Response(code, request=request)
    return cls(f"HTTP {code}", response=response, body=None)


class FakeAnthropic:
    def __init__(self, steps):
        self.steps = list(steps)
        self.calls: list[dict] = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        step = self.steps.pop(0)
        if isinstance(step, Exception):
            raise step
        return step


@pytest.fixture
def fake(monkeypatch):
    """Install a FakeAnthropic with the given steps; returns a factory."""
    monkeypatch.delenv("MOCK_CLAUDE", raising=False)
    monkeypatch.delenv("CLAUDE_MODEL", raising=False)

    def install(*steps):
        client = FakeAnthropic(steps)
        monkeypatch.setattr(cc, "_client", client)
        return client

    with patch("lib.claude_client.time.sleep"):
        yield install


class Schema(BaseModel):
    summary: str
    score: float


# ── Retries ───────────────────────────────────────────────────────────────────

def test_retries_rate_limit_then_succeeds(fake):
    client = fake(_status_error(anthropic.RateLimitError, 429), _reply('{"a": 1}'))
    text, _ = cc.call_claude("sys", "user")
    assert text == '{"a": 1}'
    assert len(client.calls) == 2


def test_retries_server_errors(fake):
    client = fake(_status_error(anthropic.InternalServerError, 529), _reply("ok"))
    cc.call_claude("sys", "user")
    assert len(client.calls) == 2


def test_does_not_retry_bad_request(fake):
    """Bug: 400 errors were retried 3 times for nothing."""
    client = fake(_status_error(anthropic.BadRequestError, 400), _reply("never"))
    with pytest.raises(anthropic.BadRequestError):
        cc.call_claude("sys", "user")
    assert len(client.calls) == 1


def test_does_not_retry_auth_error(fake):
    client = fake(_status_error(anthropic.AuthenticationError, 401))
    with pytest.raises(anthropic.AuthenticationError):
        cc.call_claude("sys", "user")
    assert len(client.calls) == 1


def test_last_rate_limit_error_is_raised_not_hidden(fake):
    """Bug: a final rate limit was replaced by a generic RuntimeError."""
    fake(*[_status_error(anthropic.RateLimitError, 429)] * cc.MAX_RETRIES)
    with pytest.raises(anthropic.RateLimitError):
        cc.call_claude("sys", "user")


# ── Truncation ────────────────────────────────────────────────────────────────

def test_truncated_answer_raises_clear_error(fake):
    fake(_reply('{"summary": "cort', stop_reason="max_tokens"))
    with pytest.raises(cc.ClaudeTruncatedError):
        cc.call_claude("sys", "user", max_tokens=50)


def test_json_call_retries_truncation_with_more_tokens(fake):
    client = fake(
        _reply('{"summary": "cort', stop_reason="max_tokens"),
        _reply('{"summary": "completo", "score": 1}'),
    )
    parsed, usage = cc.call_claude_json("sys", "user", max_tokens=100, schema=Schema)

    assert parsed["summary"] == "completo"
    assert [c["max_tokens"] for c in client.calls] == [100, 200]
    assert usage["input_tokens"] == 200  # both attempts are counted


# ── JSON parsing ──────────────────────────────────────────────────────────────

@pytest.mark.parametrize("text", [
    '{"a": 1}',
    '```json\n{"a": 1}\n```',
    '```\n{"a": 1}\n```  ',
    'Aquí está el JSON:\n{"a": 1}',
    '{"a": 1}\n\nEspero que sea útil.',
])
def test_parse_json_object_handles_common_wrappers(text):
    assert cc.parse_json_object(text) == {"a": 1}


@pytest.mark.parametrize("text", ["", "no hay json", "[1, 2]", '{"a": '])
def test_parse_json_object_rejects_non_objects(text):
    with pytest.raises(cc.ClaudeOutputError):
        cc.parse_json_object(text)


# ── Correction turn ───────────────────────────────────────────────────────────

def test_invalid_json_gets_one_correction_turn(fake):
    client = fake(_reply("lo siento, no puedo"), _reply('{"summary": "ok", "score": 0.5}'))
    parsed, _ = cc.call_claude_json("sys", "user", schema=Schema)

    assert parsed == {"summary": "ok", "score": 0.5}
    correction = client.calls[1]["messages"]
    assert [m["role"] for m in correction] == ["user", "assistant", "user"]
    assert correction[1]["content"] == "lo siento, no puedo"
    assert "no es válida" in correction[2]["content"]


def test_schema_validation_failure_gets_correction_with_field_name(fake):
    client = fake(
        _reply('{"summary": "ok", "score": "alto"}'),
        _reply('{"summary": "ok", "score": 0.9}'),
    )
    parsed, _ = cc.call_claude_json("sys", "user", schema=Schema)

    assert parsed["score"] == 0.9
    assert "score" in client.calls[1]["messages"][2]["content"]


def test_second_invalid_answer_raises(fake):
    client = fake(_reply("nada"), _reply("tampoco"))
    with pytest.raises(cc.ClaudeOutputError):
        cc.call_claude_json("sys", "user", schema=Schema)
    assert len(client.calls) == 2  # exactly one correction, no loop


def test_valid_first_answer_makes_single_call(fake):
    client = fake(_reply('{"summary": "ok", "score": 1}'))
    cc.call_claude_json("sys", "user", schema=Schema)
    assert len(client.calls) == 1


# ── Configuration ─────────────────────────────────────────────────────────────

def test_model_is_configurable(fake, monkeypatch):
    client = fake(_reply("{}"))
    monkeypatch.setenv("CLAUDE_MODEL", "claude-sonnet-4-5")
    _, usage = cc.call_claude("sys", "user")
    assert client.calls[0]["model"] == "claude-sonnet-4-5"
    assert usage["model"] == "claude-sonnet-4-5"


def test_default_model_unchanged(fake):
    client = fake(_reply("{}"))
    cc.call_claude("sys", "user")
    assert client.calls[0]["model"] == cc.DEFAULT_MODEL


def test_missing_api_key_gives_clear_message(monkeypatch):
    monkeypatch.setattr(cc, "_client", None)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    with pytest.raises(RuntimeError, match="ANTHROPIC_API_KEY is not set"):
        cc.call_claude("sys", "user")


def test_mock_mode_returns_copies(monkeypatch):
    """Callers mutating the mock dict must not change it for the next call."""
    monkeypatch.setenv("MOCK_CLAUDE", "1")
    first, _ = cc.call_claude_json("sys", "user")
    first["summary"] = "cambiado"
    second, _ = cc.call_claude_json("sys", "user")
    assert second["summary"] != "cambiado"
