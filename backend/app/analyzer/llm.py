"""Wrapper LLM ultra fin basé sur LiteLLM.

Pourquoi LiteLLM : une seule interface pour Gemini, Claude, OpenAI, Mistral, Groq…
Si tu veux switcher de provider, c'est `model="gemini/gemini-2.5-flash"` →
`model="anthropic/claude-haiku-4-5"` dans une variable d'env.

Modèle par défaut = Gemini 2.5 Flash pour ce module (vitesse + 1M tokens + analyse data correcte).
Pas de cache complexe : les analyses sont rares (1× par upload), pas de gain à mettre du cache."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass

DEFAULT_MODEL = os.getenv("ANALYZER_LLM_MODEL", "gemini/gemini-2.5-flash")


@dataclass
class LlmResult:
    text: str
    model: str
    input_tokens: int | None
    output_tokens: int | None


class LlmUnavailable(RuntimeError):
    """Levé quand aucune clé API n'est configurée. Le caller doit dégrader gracieusement."""


def _has_credentials(model: str) -> bool:
    """Heuristique simple sur la présence d'une clé API selon le provider du modèle."""
    if model.startswith("gemini/") and os.getenv("GEMINI_API_KEY"):
        return True
    if model.startswith("anthropic/") and os.getenv("ANTHROPIC_API_KEY"):
        return True
    if model.startswith("openai/") and os.getenv("OPENAI_API_KEY"):
        return True
    if model.startswith("groq/") and os.getenv("GROQ_API_KEY"):
        return True
    return False


def call(
    system: str,
    user: str,
    model: str | None = None,
    temperature: float = 0.2,
    max_tokens: int = 1500,
    response_format: str | None = None,   # "json_object" pour structured output
) -> LlmResult:
    model = model or DEFAULT_MODEL
    if not _has_credentials(model):
        raise LlmUnavailable(f"Aucune clé API configurée pour {model}")

    # Import retardé pour éviter le coût d'import si on n'appelle jamais le LLM
    import litellm  # noqa: PLC0415

    kwargs: dict = {
        "model": model,
        "temperature": temperature,
        "max_tokens": max_tokens,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    if response_format == "json_object":
        kwargs["response_format"] = {"type": "json_object"}

    resp = litellm.completion(**kwargs)
    text = resp.choices[0].message.content or ""
    usage = getattr(resp, "usage", None)
    return LlmResult(
        text=text,
        model=model,
        input_tokens=getattr(usage, "prompt_tokens", None) if usage else None,
        output_tokens=getattr(usage, "completion_tokens", None) if usage else None,
    )


def call_json(
    system: str, user: str, model: str | None = None, max_tokens: int = 1500
) -> dict:
    """Variante qui parse la sortie en JSON. Le prompt doit demander explicitement du JSON.

    Lève RuntimeError si la sortie n'est pas du JSON exploitable (y compris quand
    elle est tronquée par max_tokens) — JAMAIS un JSONDecodeError nu, pour que les
    appelants puissent dégrader gracieusement avec un seul except RuntimeError."""
    res = call(system, user, model=model, response_format="json_object", max_tokens=max_tokens)
    try:
        return json.loads(res.text)
    except json.JSONDecodeError as e:
        # Fallback : extraire le 1er objet JSON complet depuis le texte
        start = res.text.find("{")
        end = res.text.rfind("}")
        if start >= 0 and end > start:
            try:
                return json.loads(res.text[start : end + 1])
            except json.JSONDecodeError:
                pass
        raise RuntimeError(f"LLM n'a pas renvoyé de JSON exploitable: {e}") from e
