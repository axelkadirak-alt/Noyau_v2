"""Endpoint /api/analyze — pipeline d'analyse de ventes via upload Excel.

Le fichier uploadé est :
  1. Écrit dans un tempfile (toujours, pour passer un Path au pipeline)
  2. Optionnellement copié dans data/uploads/ + rapport JSON dans data/outputs/
     (uniquement si ANALYZER_PERSIST_DISK=1, sinon ignoré — utile en prod sur
     hébergeur à FS éphémère type Railway/Vercel/Fly)
  3. Passé au pipeline analyzer.schedule.analyze_file
  4. Renvoyé en JSON (AnalyzerReport)

L'appel LLM (Gemini Flash par défaut) est désactivable via ?llm=false."""

from __future__ import annotations

import os
import shutil
import tempfile
import uuid
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile

from app.analyzer.export_excel import build_xlsx
from app.analyzer.ingest import IngestError
from app.analyzer.schedule import analyze_file
from app.analyzer.types import AnalyzerReport

XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

router = APIRouter(prefix="/analyze", tags=["analyze"])

PERSIST_DISK = os.getenv("ANALYZER_PERSIST_DISK", "true").lower() in ("1", "true", "yes")
UPLOADS_DIR = Path(__file__).resolve().parents[3] / "data" / "uploads"
OUTPUTS_DIR = Path(__file__).resolve().parents[3] / "data" / "outputs"


@router.post("/upload", response_model=AnalyzerReport)
async def upload_and_analyze(
    file: UploadFile = File(...),
    llm: bool = Query(True, description="Inclure le résumé LLM (Gemini Flash)"),
    sheet: int = Query(0, description="Index de feuille à lire"),
):
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xlsm")):
        raise HTTPException(400, "Format attendu : .xlsx")

    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        shutil.copyfileobj(file.file, tmp)
        work_path = Path(tmp.name)

    persisted: Path | None = None
    if PERSIST_DISK:
        UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
        OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)
        stamp = datetime.utcnow().strftime("%Y%m%dT%H%M%S")
        safe_name = f"{stamp}_{uuid.uuid4().hex[:6]}_{Path(file.filename).name}"
        persisted = UPLOADS_DIR / safe_name
        shutil.copy(work_path, persisted)

    try:
        report = analyze_file(persisted or work_path, sheet=sheet, use_llm=llm)
    except IngestError as e:
        raise HTTPException(
            422,
            detail={
                "message": str(e),
                "seen_columns": e.seen_columns,
                "hint": "Renvoie un mapping manuel via POST /analyze/upload?mapping=…",
            },
        ) from e
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, detail=f"Erreur d'analyse: {e}") from e
    finally:
        if not PERSIST_DISK:
            work_path.unlink(missing_ok=True)

    if PERSIST_DISK and persisted is not None:
        report_path = OUTPUTS_DIR / f"{persisted.stem}.json"
        report_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")

    return report


@router.post("/export")
def export_report_xlsx(report: AnalyzerReport):
    """Convertit un AnalyzerReport (renvoyé par /upload) en classeur Excel.

    Le front renvoie le rapport qu'il détient déjà → pas de re-calcul, pas de
    dépendance à un id serveur. Réponse = fichier .xlsx en pièce jointe."""
    try:
        data = build_xlsx(report)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, detail=f"Échec génération Excel: {e}") from e

    base = Path(report.source_filename).stem or "rapport"
    filename = f"rapport_{base}.xlsx"
    return Response(
        content=data,
        media_type=XLSX_MEDIA,
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}"},
    )
