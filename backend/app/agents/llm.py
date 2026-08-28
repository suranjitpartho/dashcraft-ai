"""LiteLLM wrapper with a strict-JSON contract.

The provider is chosen from settings at call time. Groq is the active
development provider; Ollama is a supported-but-uninstalled local
alternative (dead scope for now). Providers are swappable via env with
zero code changes.
"""

import json
import re
from typing import Any

import litellm

from app.core.config import get_settings

litellm.suppress_debug_info = True


class LLMResponseError(RuntimeError):
    """Raised when the model output cannot be parsed as expected."""


def _completion(messages: list[dict[str, str]], temperature: float = 0.2) -> str:
    settings = get_settings()

    if settings.LLM_PROVIDER == "groq":
        if not settings.GROQ_API_KEY:
            raise LLMResponseError(
                "GROQ_API_KEY is not set. Generate a free key at console.groq.com "
                "and add it to your backend/.env."
            )
        model = f"groq/{settings.LLM_MODEL}"
        kwargs: dict[str, Any] = {"api_key": settings.GROQ_API_KEY}
    elif settings.LLM_PROVIDER == "ollama":
        # NOLINT: dead-scoped for now; local model not installed or tested.
        model = f"ollama/{settings.LLM_MODEL}"
        kwargs = {"api_base": settings.OLLAMA_BASE_URL}
    else:
        raise LLMResponseError(
            f"Unsupported LLM_PROVIDER: {settings.LLM_PROVIDER}"
        )

    response = litellm.completion(
        model=model,
        messages=messages,
        temperature=temperature,
        **kwargs,
    )
    content = response["choices"][0]["message"]["content"]
    return content or ""


def _extract_json(text: str) -> Any:
    """Pull the first balanced JSON object/array out of model text."""
    candidates = [
        re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL),
        re.search(r"(\{.*\})", text, re.DOTALL),
    ]
    for match in candidates:
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                continue
    raise LLMResponseError("Model did not return valid JSON.")


def complete_json(
    system: str,
    user: str,
    temperature: float = 0.2,
) -> Any:
    """Return parsed JSON from a system+user completion."""
    raw = _completion(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=temperature,
    )
    return _extract_json(raw)


def classify(json_value: Any, allowed: set[str], fallback: str) -> str:
    """Coerce a JSON result into one of the allowed string values."""
    if isinstance(json_value, str) and json_value in allowed:
        return json_value
    if isinstance(json_value, dict) and "intent" in json_value:
        intent = json_value.get("intent")
        if isinstance(intent, str) and intent in allowed:
            return intent
    return fallback
