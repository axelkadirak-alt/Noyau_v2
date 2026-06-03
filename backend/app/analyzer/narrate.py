"""Génère un résumé narratif de l'analyse à destination de l'utilisateur.

Volontairement court : 5 bullet points max, ton direct, francais.
On envoie au LLM uniquement des AGRÉGATS — jamais le DataFrame brut. Donc
quelques centaines de tokens en entrée même pour un Excel de 100k lignes.

Si aucun fournisseur LLM n'est configuré (`GEMINI_API_KEY` / `ANTHROPIC_API_KEY`
absent), on dégrade gracieusement et on construit un résumé textuel basique."""

from __future__ import annotations

import json
from datetime import date

from app.analyzer.llm import LlmUnavailable, call
from app.analyzer.types import CategorySnapshot, ReorderAction

SYSTEM_PROMPT = """Tu es un assistant d'optimisation des achats pour un grossiste alimentaire.
Tu réponds TOUJOURS en français, ton direct, concis, opérationnel.
Tu produis un résumé en 5 bullet points maximum, focalisé sur l'ACTION.
Pas de blabla, pas de "il est important de noter que".
Chaque bullet commence par un verbe à l'impératif."""


def _build_user_prompt(
    period_covered: tuple[date, date],
    categories: list[CategorySnapshot],
    actions_this_week: list[ReorderAction],
    actions_next_weeks: list[ReorderAction],
) -> str:
    # On limite ce qu'on envoie : top 8 catégories, top 12 actions immédiates.
    top_cats = sorted(categories, key=lambda c: c.total_revenue_eur, reverse=True)[:8]
    payload = {
        "periode": {"de": period_covered[0].isoformat(), "a": period_covered[1].isoformat()},
        "categories": [
            {
                "nom": c.category,
                "ca_eur": round(c.total_revenue_eur, 0),
                "skus": c.distinct_skus,
                "dlc": c.dlc_class,
                "vente_moy_jour_30d": round(c.avg_daily_qty_last_30d, 1),
                "growth_yoy_pct": round(c.yoy_growth_pct, 1) if c.yoy_growth_pct is not None else None,
            }
            for c in top_cats
        ],
        "actions_cette_semaine": [
            {
                "produit": a.product_name,
                "categorie": a.category,
                "qty": a.suggested_qty,
                "cadence": a.cadence,
                "priorite": a.priority,
                "raison": a.reason,
            }
            for a in actions_this_week[:12]
        ],
        "nb_actions_2_prochaines_semaines": len(actions_next_weeks),
    }
    return (
        "Voici l'analyse synthétique des ventes. Produis 5 bullet points maximum "
        "qui disent CONCRÈTEMENT quoi faire cette semaine (quels produits commander en "
        "priorité, quelles catégories surveiller, quel risque).\n\n"
        f"```json\n{json.dumps(payload, ensure_ascii=False, indent=2)}\n```"
    )


def _fallback_summary(
    actions_this_week: list[ReorderAction],
    actions_next_weeks: list[ReorderAction],
    categories: list[CategorySnapshot],
) -> str:
    lines: list[str] = []

    top_actions = sorted(actions_this_week, key=lambda a: a.priority)[:5]
    if top_actions:
        lines.append("**Cette semaine, prioritaire :**")
        for a in top_actions:
            lines.append(f"- Commander **{a.suggested_qty:g}** de _{a.product_name}_ ({a.cadence}, priorité {a.priority})")

    rising = [c for c in categories if (c.yoy_growth_pct or 0) > 20]
    if rising:
        lines.append("")
        lines.append("**Catégories en croissance YoY > +20% :** " + ", ".join(c.category for c in rising[:5]))

    if actions_next_weeks:
        lines.append("")
        lines.append(f"**À planifier** : {len(actions_next_weeks)} actions sur les 2 prochaines semaines (DLC moyenne / longue).")

    return "\n".join(lines) or "Aucune action immédiate."


def summarize(
    period_covered: tuple[date, date],
    categories: list[CategorySnapshot],
    actions_this_week: list[ReorderAction],
    actions_next_weeks: list[ReorderAction],
    use_llm: bool = True,
) -> tuple[str, str | None]:
    """Renvoie (texte_narratif, modèle_utilisé). modèle = None si fallback.

    `use_llm=False` (ou clé API absente) -> résumé textuel de secours, jamais None."""
    if not use_llm:
        return _fallback_summary(actions_this_week, actions_next_weeks, categories), None
    user_prompt = _build_user_prompt(period_covered, categories, actions_this_week, actions_next_weeks)
    try:
        res = call(SYSTEM_PROMPT, user_prompt, max_tokens=800)
        return res.text.strip(), res.model
    except LlmUnavailable:
        return _fallback_summary(actions_this_week, actions_next_weeks, categories), None
    except Exception as e:  # noqa: BLE001
        return f"{_fallback_summary(actions_this_week, actions_next_weeks, categories)}\n\n_LLM indisponible: {e}_", None
