"""Thin wrapper around Anthropic SDK with retry logic and cost tracking.

Every LLM call in the pipeline goes through here. Responsibilities:
- retry transient API errors (and only those);
- detect answers cut off by max_tokens;
- parse the JSON object out of the reply robustly;
- optionally validate it against a Pydantic model and, if it's invalid,
  ask Claude once to correct it (the "retry with stricter prompt" step).
"""

import json
import os
import time

import anthropic
import structlog
from pydantic import BaseModel, ValidationError

logger = structlog.get_logger(__name__)

DEFAULT_MODEL = "claude-haiku-4-5-20251001"
MAX_RETRIES = 3
RETRY_DELAY = 2.0  # seconds; multiplied by the attempt number

# Kept for backwards compatibility with code that reads the module constant.
MODEL = DEFAULT_MODEL


class ClaudeOutputError(Exception):
    """Claude answered, but the answer can't be used (cut off, not JSON, invalid)."""


class ClaudeTruncatedError(ClaudeOutputError):
    """The answer hit max_tokens and is incomplete."""


def get_model() -> str:
    """Model to use: CLAUDE_MODEL env var, or the default."""
    return os.environ.get("CLAUDE_MODEL") or DEFAULT_MODEL


# --- Mock responses (used when MOCK_CLAUDE=1) ---

_MOCK_USAGE: dict = {"input_tokens": 0, "output_tokens": 0, "model": "mock"}

_MOCK_EXTRACTION: dict = {
    "summary": "Disposición normativa de prueba que modifica la regulación del sector primario a nivel nacional.",
    "relevant_for_businesses": True,
    "affected_sectors": ["0111", "0311", "4711", "5610"],
    "affected_entity_types": ["SL", "SA", "autonomo"],
    "geographic_scope": ["nacional"],
    "effective_date": None,
    "modifies_law": None,
    "deadline": None,
    "relevance_tags": ["ayudas", "normativa-sectorial", "obligaciones-formales"],
}

_MOCK_IMPACT: dict = {
    "is_affected": True,
    "confidence": 0.82,
    "specific_obligation": "El cliente debe revisar y adaptar sus procedimientos conforme a la nueva normativa.",
    "required_action": "Revisar documentación y presentar declaración responsable antes del plazo indicado.",
    "deadline": None,
    "non_compliance_risk": "Posibles sanciones administrativas y pérdida de beneficios fiscales.",
    "priority": "media",
    "impact_summary": "Esta disposición afecta directamente a la actividad del cliente según su sector CNAE y ámbito geográfico.",
}


# --- Client and retry policy ---

_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        if not os.environ.get("ANTHROPIC_API_KEY"):
            raise RuntimeError(
                "ANTHROPIC_API_KEY is not set. Add it to .env, or set MOCK_CLAUDE=1 "
                "to run without calling the API."
            )
        _client = anthropic.Anthropic()
    return _client


def _is_retryable(error: Exception) -> bool:
    """Only errors that can succeed on a second try are retried:
    rate limits, timeouts/connection problems, 5xx and 529 (overloaded)."""
    if isinstance(error, (anthropic.RateLimitError, anthropic.APIConnectionError)):
        return True  # APITimeoutError is a subclass of APIConnectionError
    if isinstance(error, anthropic.APIStatusError):
        return error.status_code >= 500
    return False


def call_claude(
    system: str,
    user: str,
    max_tokens: int = 1024,
    temperature: float = 0.0,
    messages: list[dict] | None = None,
) -> tuple[str, dict]:
    """
    Call Claude and return (response_text, usage_stats).

    `messages` overrides the single user message (used for the correction
    turn). Retries transient errors up to MAX_RETRIES times; any other API
    error is raised immediately. Raises ClaudeTruncatedError if the answer
    was cut off by max_tokens.
    """
    client = _get_client()
    model = get_model()
    conversation = messages or [{"role": "user", "content": user}]

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info("claude_request", model=model, attempt=attempt, user_chars=len(user))
            message = client.messages.create(
                model=model,
                max_tokens=max_tokens,
                temperature=temperature,
                system=system,
                messages=conversation,
            )
        except anthropic.APIError as e:
            if not _is_retryable(e) or attempt == MAX_RETRIES:
                raise
            wait = RETRY_DELAY * attempt
            logger.warning("claude_retry", error=str(e), attempt=attempt, wait=wait)
            time.sleep(wait)
            continue

        text = "".join(
            block.text for block in message.content if getattr(block, "type", "") == "text"
        )
        usage = {
            "input_tokens": message.usage.input_tokens,
            "output_tokens": message.usage.output_tokens,
            "model": model,
            "stop_reason": message.stop_reason,
        }
        logger.info(
            "claude_response",
            input_tokens=usage["input_tokens"],
            output_tokens=usage["output_tokens"],
            stop_reason=message.stop_reason,
        )
        if message.stop_reason == "max_tokens":
            error = ClaudeTruncatedError(
                f"Claude's answer was cut off at max_tokens={max_tokens}"
            )
            error.usage = usage  # type: ignore[attr-defined]
            error.text = text  # type: ignore[attr-defined]
            raise error
        return text, usage

    raise AssertionError("unreachable")  # pragma: no cover


# --- JSON handling ---

def parse_json_object(text: str) -> dict:
    """Extract the JSON object from a reply.

    Handles markdown fences and short text before/after the object
    (e.g. 'Aquí está el JSON: {...}'). Raises ClaudeOutputError otherwise.
    """
    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.split("\n")[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        stripped = "\n".join(lines).strip()

    try:
        parsed = json.loads(stripped)
    except json.JSONDecodeError:
        start = stripped.find("{")
        if start == -1:
            raise ClaudeOutputError("No JSON object found in Claude's answer") from None
        try:
            parsed, _ = json.JSONDecoder().raw_decode(stripped[start:])
        except json.JSONDecodeError as e:
            raise ClaudeOutputError(f"Invalid JSON in Claude's answer: {e}") from None

    if not isinstance(parsed, dict):
        raise ClaudeOutputError(f"Expected a JSON object, got {type(parsed).__name__}")
    return parsed


def _add_usage(total: dict, extra: dict) -> dict:
    return {
        **total,
        "input_tokens": total.get("input_tokens", 0) + extra.get("input_tokens", 0),
        "output_tokens": total.get("output_tokens", 0) + extra.get("output_tokens", 0),
    }


def _correction_prompt(error: str) -> str:
    return (
        "Tu respuesta anterior no es válida.\n"
        f"Error: {error}\n\n"
        "Devuelve ÚNICAMENTE el objeto JSON corregido, con exactamente los campos "
        "del esquema indicado en las instrucciones. Sin texto adicional ni bloques "
        "de código markdown. Usa null para los campos desconocidos y fechas en "
        "formato YYYY-MM-DD."
    )


def _parse_and_validate(text: str, schema: type[BaseModel] | None) -> dict:
    parsed = parse_json_object(text)
    if schema is not None:
        try:
            schema.model_validate(parsed)
        except ValidationError as e:
            raise ClaudeOutputError(_short_validation_error(e)) from e
    return parsed


def _short_validation_error(e: ValidationError) -> str:
    parts = [
        f"{'.'.join(str(p) for p in err['loc']) or '(raíz)'}: {err['msg']}"
        for err in e.errors()[:5]
    ]
    return "; ".join(parts)


def call_claude_json(
    system: str,
    user: str,
    max_tokens: int = 1024,
    schema: type[BaseModel] | None = None,
) -> tuple[dict, dict]:
    """
    Call Claude expecting a JSON object. Returns (parsed_dict, usage_stats).

    If the answer isn't a valid JSON object (or, when `schema` is given,
    doesn't validate against it), Claude gets ONE follow-up message with the
    exact error and is asked for corrected JSON. If the answer was cut off by
    max_tokens, it is retried once with twice the token budget. A second
    failure raises ClaudeOutputError.

    When MOCK_CLAUDE=1 env var is set, returns a hardcoded mock response
    without calling the API.
    """
    if os.environ.get("MOCK_CLAUDE") == "1":
        # Detect call type by presence of the impact-analysis user-message header
        if "--- DISPOSICIÓN NORMATIVA ---" in user:
            logger.debug("mock_claude_impact")
            return dict(_MOCK_IMPACT), dict(_MOCK_USAGE)
        logger.debug("mock_claude_extraction")
        return dict(_MOCK_EXTRACTION), dict(_MOCK_USAGE)

    # First attempt
    try:
        text, usage = call_claude(system, user, max_tokens=max_tokens)
    except ClaudeTruncatedError as e:
        logger.warning("claude_truncated_retry", max_tokens=max_tokens)
        first_usage = getattr(e, "usage", {})
        text, usage = call_claude(system, user, max_tokens=max_tokens * 2)
        usage = _add_usage(usage, first_usage)

    try:
        return _parse_and_validate(text, schema), usage
    except ClaudeOutputError as e:
        error = str(e)
        logger.warning("claude_invalid_output_retry", error=error)

    # One correction turn: show Claude its own answer and the exact problem
    conversation = [
        {"role": "user", "content": user},
        {"role": "assistant", "content": text.strip() or "(respuesta vacía)"},
        {"role": "user", "content": _correction_prompt(error)},
    ]
    text, retry_usage = call_claude(system, user, max_tokens=max_tokens, messages=conversation)
    usage = _add_usage(retry_usage, usage)
    try:
        return _parse_and_validate(text, schema), usage
    except ClaudeOutputError as e:
        logger.error("claude_invalid_output", error=str(e), text=text[:500])
        raise
