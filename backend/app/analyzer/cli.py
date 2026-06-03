"""Usage :
    python -m app.analyzer.cli ../data/uploads/ventes_2024_2025_2026.xlsx
    python -m app.analyzer.cli file.xlsx --no-llm --out report.json --sheet 0

Affiche un résumé court dans le terminal et écrit le JSON complet sur disque."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from app.analyzer.schedule import analyze_file


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Noyau analyzer — analyse un fichier de ventes Excel")
    p.add_argument("file", help="Chemin vers le fichier .xlsx")
    p.add_argument("--sheet", default=0, help="Index ou nom de feuille (défaut : 0)")
    p.add_argument("--no-llm", action="store_true", help="Désactive l'appel LLM (fallback texte)")
    p.add_argument("--out", help="Chemin où écrire le JSON complet (défaut : ./<file>_report.json)")
    args = p.parse_args(argv)

    src = Path(args.file)
    if not src.exists():
        print(f"Fichier introuvable: {src}", file=sys.stderr)
        return 2

    sheet: str | int = args.sheet
    try:
        sheet = int(sheet)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        pass

    report = analyze_file(src, sheet=sheet, use_llm=not args.no_llm)
    out_path = Path(args.out or src.with_suffix("").as_posix() + "_report.json")
    out_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")

    # Résumé console
    print(f"\n=== {report.source_filename} ===")
    print(f"Lignes ingérées : {report.rows_ingested}")
    print(f"Période         : {report.period_covered[0]} → {report.period_covered[1]}")
    print(f"Catégories      : {len(report.categories)}")
    print(f"Actions cette semaine     : {len(report.reorder_actions_this_week)}")
    print(f"Actions 2 prochaines sem. : {len(report.reorder_actions_next_two_weeks)}")
    if report.narrative:
        print("\n--- Recommandations ---")
        print(report.narrative)
    print(f"\nRapport complet → {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
