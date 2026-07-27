import json
from groq import Groq
from app.config import settings

_client = Groq(api_key=settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None


def call_groq(prompt: str, system: str = "", model: str = None, json_mode: bool = False) -> str:
    """Thin wrapper around the Groq chat completion API.

    Raises RuntimeError if no API key is configured, so callers/nodes can
    fall back gracefully during local development/demo without a key.
    """
    if _client is None:
        raise RuntimeError("GROQ_API_KEY not configured")

    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    kwargs = {}
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}

    resp = _client.chat.completions.create(
        model=model or settings.EXTRACTION_MODEL,
        messages=messages,
        temperature=0.2,
        max_tokens=1024,
        **kwargs,
    )
    return resp.choices[0].message.content


def call_groq_json(prompt: str, system: str = "", model: str = None) -> dict:
    raw = call_groq(prompt, system=system, model=model, json_mode=True)
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        # Model occasionally wraps JSON in markdown fences; strip and retry.
        cleaned = raw.strip().strip("`")
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:]
        return json.loads(cleaned)
