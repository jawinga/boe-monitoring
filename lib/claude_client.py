"""Thin wrapper around Anthropic SDK with retry logic and cost tracking."""

import json
import os
import time

import anthropic
import structlog

logger = structlog.get_logger(__name__)

MODEL = "claude-haiku-4-5-20251001"
MAX_RETRIES = 3
RETRY_DELAY = 2.0  # seconds

# --- Mock responses (used when MOCK_CLAUDE=1) ---

_MOCK_USAGE: dict = {"input_tokens": 0, "output_tokens": 0, "model": "mock"}

_MOCK_EXTRACTION: dict = {
    "summary": "Disposición normativa de prueba que modifica la regulación del sector primario a nivel nacional.",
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


def call_claude(
    system: str,
    user: str,
    max_tokens: int = 1024,
    temperature: float = 0.0,
) -> tuple[str, dict]:
    """
    Call Claude and return (response_text, usage_stats).

    Retries up to MAX_RETRIES times on transient errors.
    """
    client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])

    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info("claude_request", model=MODEL, attempt=attempt, user_chars=len(user))
            message = client.messages.create(
                model=MODEL,
                max_tokens=max_tokens,
                temperature=temperature,
                system=system,
                messages=[{"role": "user", "content": user}],
            )

            text = message.content[0].text
            usage = {
                "input_tokens": message.usage.input_tokens,
                "output_tokens": message.usage.output_tokens,
                "model": MODEL,
            }
            logger.info(
                "claude_response",
                input_tokens=usage["input_tokens"],
                output_tokens=usage["output_tokens"],
            )
            return text, usage

        except anthropic.RateLimitError:
            wait = RETRY_DELAY * attempt
            logger.warning("claude_rate_limit", attempt=attempt, wait=wait)
            time.sleep(wait)
        except anthropic.APIError as e:
            if attempt == MAX_RETRIES:
                raise
            logger.warning("claude_api_error", error=str(e), attempt=attempt)
            time.sleep(RETRY_DELAY)

    raise RuntimeError(f"Claude API failed after {MAX_RETRIES} retries")


def call_claude_json(
    system: str,
    user: str,
    max_tokens: int = 1024,
) -> tuple[dict, dict]:
    """
    Call Claude expecting a JSON response. Returns (parsed_dict, usage_stats).
    Strips markdown code fences if present.

    When MOCK_CLAUDE=1 env var is set, returns a hardcoded mock response
    without calling the API.
    """
    if os.environ.get("MOCK_CLAUDE") == "1":
        # Detect call type by presence of the impact-analysis user-message header
        if "--- DISPOSICIÓN NORMATIVA ---" in user:
            logger.debug("mock_claude_impact")
            return _MOCK_IMPACT, _MOCK_USAGE
        logger.debug("mock_claude_extraction")
        return _MOCK_EXTRACTION, _MOCK_USAGE

    text, usage = call_claude(system, user, max_tokens=max_tokens)

    # Strip ```json ... ``` fences if Claude wraps the output
    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.split("\n")
        stripped = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])

    parsed = json.loads(stripped)
    return parsed, usage
