"""Lecture d'un fichier .xlsx → DataFrame normalisé.

Stratégie :
  1. On lit la 1ʳᵉ feuille avec pandas+openpyxl
  2. On normalise les noms de colonnes (lowercase, sans accents)
  3. On essaye un mapping automatique sur des noms courants (date, sku, produit, catégorie…)
  4. Si certaines colonnes essentielles manquent, on lève IngestError avec la liste des colonnes
     vues — le caller (CLI ou endpoint) peut alors proposer un mapping manuel ou demander
     au LLM de mapper.

Colonnes cibles attendues en sortie :
    date (datetime), sku (str), product_name (str), category (str|None),
    quantity (float), unit_price_eur (float|None), customer (str|None)"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

TARGET_COLUMNS = ["date", "sku", "product_name", "category", "quantity", "unit_price_eur", "customer"]
REQUIRED = {"date", "product_name", "quantity"}  # le minimum pour pouvoir analyser

# Synonymes connus pour chaque colonne cible. Toujours en lowercase sans accents.
# Multilingue : FR + EN + TR (exports turcs fréquents chez nos grossistes).
SYNONYMS: dict[str, list[str]] = {
    "date":            ["date", "datevente", "datedevente", "jour", "datetransaction", "datemvt", "date_facture",
                        # TR : "Belge tarihi" (date du document), "Tarih", "Fatura tarihi"
                        "belgetarihi", "tarih", "faturatarihi", "satistarihi", "islemtarihi"],
    "sku":             ["sku", "code", "codearticle", "codeproduit", "reference", "ref", "refproduit", "ean", "codebarre",
                        # TR : "Stok kodu", "Ürün kodu", "Barkod"
                        "stokkodu", "urunkodu", "barkod", "malzemekodu"],
    "product_name":    ["produit", "designation", "libelle", "article", "nomproduit", "intitule", "description",
                        # TR : "Ürün ismi", "Ürün adı", "Stok adı", "Malzeme"
                        "urunismi", "urunadi", "stokadi", "malzeme", "malzemeadi", "urun"],
    "category":        ["categorie", "famille", "rayon", "sousfamille", "groupe", "departement", "type",
                        # TR : "Kategori", "Grup", "Ürün grubu", "Reyon"
                        "kategori", "grup", "urungrubu", "anagrup", "reyon", "altgrup"],
    "quantity":        ["quantite", "qte", "qty", "volume", "qtevendue", "nombre",
                        # TR : "Miktar", "Adet"
                        "miktar", "adet", "satismiktari"],
    "unit_price_eur":  ["prixunitaire", "puht", "pu", "prix", "tarif", "prixunit", "pttc",
                        # TR : "Birim fiyatı (KDV'siz)", "Birim fiyat", "Fiyat"
                        "birimfiyatikdvsiz", "birimfiyati", "birimfiyat", "fiyat", "tutar"],
    "customer":        ["client", "customer", "acheteur", "destinataire", "raisonsociale", "nomclient",
                        # TR : "Müşteri", "Cari", "Cari ünvanı", "Alıcı"
                        "musteri", "musteriadi", "cari", "cariunvani", "alici"],
}


class IngestError(Exception):
    def __init__(self, message: str, seen_columns: list[str] | None = None):
        super().__init__(message)
        self.seen_columns = seen_columns or []


@dataclass
class IngestResult:
    df: pd.DataFrame
    mapping_used: dict[str, str]      # target_col -> source_col
    rows_total: int
    rows_kept: int
    seen_columns: list[str]


def _normalize(s: str) -> str:
    # Le « i sans point » turc (ı, U+0131) et le İ majuscule ne se réduisent pas à "i"
    # via NFD : on les force explicitement, sinon "fiyatı" ≠ "fiyati".
    s = s.replace("ı", "i").replace("İ", "i").replace("I", "i")
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return "".join(c for c in s.lower() if c.isalnum())


def _auto_map(seen: list[str]) -> dict[str, str]:
    """Essaye de mapper chaque colonne cible à une colonne vue, via les synonymes."""
    normalized = {col: _normalize(col) for col in seen}
    mapping: dict[str, str] = {}
    for target, syns in SYNONYMS.items():
        for syn in syns:
            for original, norm in normalized.items():
                if norm == syn:
                    mapping[target] = original
                    break
            if target in mapping:
                break
    return mapping


def read_excel(
    path: str | Path,
    sheet: str | int = 0,
    mapping_override: dict[str, str] | None = None,
) -> IngestResult:
    """Lit le fichier et renvoie un DataFrame normalisé sur TARGET_COLUMNS.

    `mapping_override` permet au caller de fournir un mapping
    (ex. obtenu via LLM ou via une UI), dans le format `{target: source}`."""

    path = Path(path)
    raw = pd.read_excel(path, sheet_name=sheet, engine="openpyxl")
    seen = list(raw.columns.astype(str))

    mapping = _auto_map(seen)
    if mapping_override:
        mapping.update(mapping_override)

    missing_required = REQUIRED - mapping.keys()
    if missing_required:
        raise IngestError(
            f"Colonnes essentielles introuvables : {sorted(missing_required)}. "
            f"Colonnes vues dans le fichier : {seen}.",
            seen_columns=seen,
        )

    # Construction du DataFrame de sortie
    df = pd.DataFrame()
    for target in TARGET_COLUMNS:
        src = mapping.get(target)
        if src is None:
            df[target] = pd.NA
        else:
            df[target] = raw[src]

    rows_total = len(df)

    # Parsing dates : on accepte un mix string/datetime
    df["date"] = pd.to_datetime(df["date"], errors="coerce", dayfirst=True)
    df = df.dropna(subset=["date"])

    # Quantités → float, supprime les lignes non parseables
    df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce")
    df = df.dropna(subset=["quantity"])
    df = df[df["quantity"] > 0]

    df["unit_price_eur"] = pd.to_numeric(df["unit_price_eur"], errors="coerce")

    # Nettoie le SKU : si absent, on dérive un pseudo-SKU à partir du nom produit
    df["sku"] = df["sku"].astype("string")
    if df["sku"].isna().all():
        df["sku"] = df["product_name"].astype("string").str.slice(0, 24).str.upper()

    df["product_name"] = df["product_name"].astype("string").str.strip()
    df["category"] = df["category"].astype("string").str.strip()

    df = df.sort_values("date").reset_index(drop=True)

    return IngestResult(
        df=df,
        mapping_used=mapping,
        rows_total=rows_total,
        rows_kept=len(df),
        seen_columns=seen,
    )
