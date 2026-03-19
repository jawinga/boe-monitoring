"""Thin wrapper around Anthropic SDK with retry logic and cost tracking."""

import json
import os
import time

import anthropic
import structlog

logger = structlog.get_logger(__name__)

MODEL = "claude-sonnet-4-6"
MAX_RETRIES = 3
RETRY_DELAY = 2.0  # seconds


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
    """
    text, usage = call_claude(system, user, max_tokens=max_tokens)

    # Strip ```json ... ``` fences if Claude wraps the output
    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.split("\n")
        stripped = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])

    parsed = json.loads(stripped)
    return parsed, usage
