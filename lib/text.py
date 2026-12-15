"""Text helpers for building LLM inputs."""

TRUNCATION_MARKER = "[...texto truncado...]"


def truncate_head_tail(text: str, max_chars: int, head_ratio: float = 0.65) -> str:
    """Keep the beginning AND the end of a long text.

    In Spanish legislation the entry into force ("entrada en vigor") and most
    deadlines sit in the disposiciones finales at the END of the text, so a
    plain text[:max_chars] loses exactly the dates we need. The middle
    (usually the long articulado) is what gets dropped instead.
    """
    if len(text) <= max_chars:
        return text
    head_chars = int(max_chars * head_ratio)
    tail_chars = max_chars - head_chars
    head = text[:head_chars].rstrip()
    tail = text[-tail_chars:].lstrip() if tail_chars > 0 else ""
    omitted = len(text) - head_chars - tail_chars
    return (
        f"{head}\n\n{TRUNCATION_MARKER} "
        f"(se omiten {omitted} caracteres de la parte central)\n\n{tail}"
    )
