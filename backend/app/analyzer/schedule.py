"""Orchestrateur du pipeline complet : Excel -> AnalyzerReport.

Pas confondre avec une planification cron (l'envoi d'email hebdo, c'est ailleurs).
Ce fichier ASSEMBLE les étapes (ingest, enrich, analyze, reorder, narrate)."""

from __future__ import annotations

from datetime import date
from pathlib import Path

from app.analyzer import (
    analyze,
    categorize_llm,
    enrich,
    ingest,
    narrate,
    reorder_rules,
)
from app.analyzer.types import AnalyzerReport


def analyze_file(
    path: str | Path,
    sheet: str | int = 0,
    use_llm: bool = True,
    mapping_override: dict[str, str] | None = None,
    today: date | None = None,
) -> AnalyzerReport:
    """Pipeline complet. Retourne un AnalyzerReport prêt à sérialiser."""

    path = Path(path)
    ingest_res = ingest.read_excel(path, sheet=sheet, mapping_override=mapping_override)
    df = enrich.add_features(ingest_res.df)

    # Filet LLM : ne traite QUE le résidu non reconnu par l'heuristique, avec cache
    # disque. No-op si aucune clé API (use_llm respecté). Cohérent avec le mode
    # dégradé du reste du pipeline.
    df, _ = categorize_llm.fill_with_llm(df, use_llm=use_llm)

    a = analyze.run_full_analysis(df)
    # DLC par produit issue des ventes (nom produit inclus), pas de la seule catégorie :
    # sinon un fichier sans colonne catégorie range tous les produits en une DLC unique.
    dlc_map = analyze.dlc_by_sku(df)
    # Réassort sur TOUT le catalogue actif (pas seulement le top 25) : le filtre
    # "vélocité 30j > 0" dans build_actions écarte de lui-même les produits dormants.
    actions_now, actions_next = reorder_rules.build_actions(a["all_products"], dlc_map, today=today)

    # Toujours produire un narratif : summarize() dégrade en résumé texte si use_llm=False
    # ou si aucune clé API n'est configurée (cf. guide utilisateur — mode dégradé sans IA).
    narrative, model_used = narrate.summarize(
        a["period_covered"], a["categories"], actions_now, actions_next, use_llm=use_llm
    )

    return AnalyzerReport(
        source_filename=path.name,
        rows_ingested=a["rows_ingested"],
        period_covered=a["period_covered"],
        categories=a["categories"],
        top_products=a["top_products"],
        flop_products=a["flop_products"],
        heatmap_monthly=a["heatmap_monthly"],
        seasonality=a["seasonality"],
        reorder_actions_this_week=actions_now,
        reorder_actions_next_two_weeks=actions_next,
        narrative=narrative,
        llm_model_used=model_used,
    )
