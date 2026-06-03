"""Ajoute des features dérivées et classifie chaque ligne en classe DLC.

La classe DLC est déduite du nom de catégorie via une table de règles. C'est
intentionnellement HEURISTIQUE : ça marche tout de suite sans config, et reste
configurable via DLC_RULES si l'utilisateur veut affiner. Pas besoin de LLM ici."""

from __future__ import annotations

import unicodedata

import pandas as pd

from app.analyzer.categorize import infer_category
from app.analyzer.types import DlcClass

# Mots-clés (sans accents, lowercase) -> classe DLC.
# Ordre = priorité décroissante. Premier match gagne.
DLC_RULES: list[tuple[str, DlcClass]] = [
    # === DLC courte (< 7 jours) : alerte hebdo ===
    ("frais",          "short"),
    ("viande",         "short"),
    ("volaille",       "short"),
    ("poisson",        "short"),
    ("poissonnerie",   "short"),
    ("charcuterie",    "short"),
    ("traiteur",       "short"),
    ("yaourt",         "short"),
    ("yogurt",         "short"),   # variante TR/EN
    ("fromagecoupe",   "short"),
    ("patisserie",     "short"),
    ("boulangerie",    "short"),
    ("legumefrais",    "short"),
    ("fruitfrais",     "short"),
    ("herbe",          "short"),
    ("fruitslegumes",  "short"),
    # charcuterie / produits carnés transformés (classés au NOM produit si pas de catégorie)
    ("salami",         "short"),
    ("salam",          "short"),   # TR
    ("saucisson",      "short"),
    ("saucisse",       "short"),
    ("sucuk",          "short"),   # saucisse TR
    ("jambon",         "short"),
    ("lardon",         "short"),
    ("chorizo",        "short"),
    ("merguez",        "short"),
    ("pastirma",       "short"),   # TR
    ("kasar",          "short"),   # fromage TR (kaşar)
    ("kashkaval",      "short"),   # kaşkaval (fromage)
    ("kaskaval",       "short"),
    ("feta",           "short"),
    ("mozzarella",     "short"),
    ("kofte",          "short"),   # boulettes (köfte / cig köfte)
    ("boulette",       "short"),
    ("pain",           "short"),   # pain / burger buns frais
    ("boulgour",       "short"),

    # === DLC moyenne (7-30 jours) : bi-mensuel ===
    ("fromage",        "medium"),
    ("creme",          "medium"),
    ("lait",           "medium"),
    ("oeuf",           "medium"),
    ("surgele",        "medium"),
    ("plat",           "medium"),

    # === DLC longue (> 30 jours) : mensuel ===
    ("epicerie",       "long"),
    ("conserve",       "long"),
    ("huile",          "long"),
    ("vinaigre",       "long"),
    ("riz",            "long"),
    ("pates",          "long"),
    ("farine",         "long"),
    ("semoule",        "long"),
    ("sucre",          "long"),
    ("sel",            "long"),
    ("epice",          "long"),
    ("the",            "long"),
    ("cafe",           "long"),
    ("boisson",        "long"),
    ("eau",            "long"),
    ("soda",           "long"),
    ("jus",            "long"),
    ("alcool",         "long"),
    ("hygiene",        "long"),
    ("entretien",      "long"),
    ("droguerie",      "long"),
    ("chips",          "long"),    # snacks secs
    ("snack",          "long"),
    ("biscuit",        "long"),
    ("gateau",         "long"),
    ("chocolat",       "long"),
    ("bonbon",         "long"),
]


def _classify_dlc(category: str | None) -> DlcClass:
    # pd.isna EN PREMIER : `not pd.NA` lève "boolean value of NA is ambiguous".
    if pd.isna(category) or not category:
        return "unknown"
    # Les mots-clés DLC_RULES sont sans accents : on normalise de la même façon
    # (NFKD + suppression des diacritiques) sinon "Épicerie" ne matche pas "epicerie".
    # NFKD ne décompose pas les ligatures œ/æ -> on les déplie d'abord ("Œufs" -> "oeufs").
    lowered = category.lower().replace("œ", "oe").replace("æ", "ae")
    decomposed = unicodedata.normalize("NFKD", lowered)
    norm = "".join(c for c in decomposed if c.isalnum() and not unicodedata.combining(c))
    for keyword, dlc in DLC_RULES:
        if keyword in norm:
            return dlc
    return "unknown"


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """Renvoie une copie enrichie. Colonnes ajoutées :
        year, quarter, month, week, dow, is_weekend,
        revenue_eur, dlc_class, period_month, period_week."""
    out = df.copy()
    out["year"]    = out["date"].dt.year
    out["quarter"] = out["date"].dt.quarter
    out["month"]   = out["date"].dt.month
    out["week"]    = out["date"].dt.isocalendar().week.astype(int)
    out["dow"]     = out["date"].dt.dayofweek
    out["is_weekend"] = out["dow"].isin([5, 6])

    out["revenue_eur"] = (out["quantity"] * out["unit_price_eur"]).fillna(0.0)

    # Catégorie inférée depuis le NOM produit (label + DLC), bilingue FR/TR.
    # Beaucoup d'exports grossistes TR n'ont aucune colonne catégorie : sans ça
    # tout finit en « Non catégorisé / long ». On ne l'utilise QUE pour combler
    # les trous — une catégorie explicite dans le fichier reste prioritaire.
    inferred = out["product_name"].map(infer_category)
    inferred_label = inferred.map(lambda t: t[0])
    inferred_dlc = inferred.map(lambda t: t[1])

    has_cat = out["category"].notna() & (out["category"].astype("string").str.len() > 0)
    out["category"] = out["category"].where(has_cat, inferred_label).astype("string")

    # DLC : priorité à la catégorie (explicite ou inférée), sinon DLC inférée du nom.
    cat_dlc = out["category"].map(_classify_dlc)
    out["dlc_class"] = cat_dlc.where(cat_dlc != "unknown", inferred_dlc).astype("string")

    out["period_month"] = out["date"].dt.strftime("%Y-%m")
    out["period_week"]  = out["date"].dt.strftime("%G-W%V")

    return out
