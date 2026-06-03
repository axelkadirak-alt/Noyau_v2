"""Analyzer — pipeline d'analyse de ventes à partir d'un fichier Excel.

Flux principal :
    file.xlsx
        → ingest.read_excel              (pandas + openpyxl, normalisation colonnes)
        → enrich.add_features            (date features, classification DLC)
        → analyze.run_full_analysis      (stats par produit / catégorie / période)
        → reorder_rules.build_schedule   (calendrier de commandes selon DLC)
        → narrate.summarize              (1 call LLM, optionnel)
        → AnalyzerReport

Conçu pour tourner aussi bien en CLI (`python -m app.analyzer.cli`) que
via l'endpoint FastAPI `/api/analyze/upload`."""

from app.analyzer.types import AnalyzerReport, ReorderAction

__all__ = ["AnalyzerReport", "ReorderAction"]
