"""Génère un sample Excel de ventes pour tester l'analyzer en local.

Usage : python backend/scripts/gen_sample_excel.py
Sortie : data/samples/ventes_synthetic.xlsx (2024 + 2025 + 2026 partiel)

Reproduit un grossiste alimentaire fictif avec 30 SKU, 8 catégories (mix DLC
courte / moyenne / longue), saisonnalité hebdo + annuelle, croissance YoY."""

from __future__ import annotations

import random
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

random.seed(42)

CATALOG: list[tuple[str, str, str]] = [
    # (sku, libellé, catégorie) → catégorie utilisée pour DLC
    ("VF-001", "Tomates grappe 5kg",        "Fruits & légumes frais"),
    ("VF-002", "Courgettes vrac 10kg",       "Fruits & légumes frais"),
    ("VF-003", "Salade batavia carton x12",  "Fruits & légumes frais"),
    ("VF-004", "Persil frais botte x20",     "Fruits & légumes frais"),
    ("VI-001", "Viande hachée 15% 5kg",      "Viande fraîche"),
    ("VI-002", "Poulet entier 1.5kg x6",     "Viande fraîche"),
    ("VI-003", "Merguez fraîches 5kg",       "Charcuterie traiteur"),
    ("VI-004", "Cordon bleu 5kg",            "Charcuterie traiteur"),
    ("PO-001", "Filets de cabillaud 5kg",    "Poissonnerie"),
    ("PO-002", "Crevettes décortiquées 2kg", "Poissonnerie"),
    ("PR-001", "Yaourt nature 1kg x6",       "Yaourts et desserts frais"),
    ("PR-002", "Feta 1kg x4",                "Fromage à la coupe"),
    ("PR-003", "Emmental râpé 1kg x6",       "Fromage rapé"),
    ("PR-004", "Lait demi-écrémé 1L x12",    "Crémerie"),
    ("PR-005", "Œufs cal. M 30",             "Œufs"),
    ("EP-001", "Huile olive 5L",             "Épicerie sèche"),
    ("EP-002", "Riz basmati 5kg",            "Épicerie sèche"),
    ("EP-003", "Pâtes penne 5kg",            "Épicerie sèche"),
    ("EP-004", "Semoule moyenne 5kg",        "Épicerie sèche"),
    ("EP-005", "Pois chiches secs 5kg",      "Épicerie sèche"),
    ("EP-006", "Lentilles vertes 5kg",       "Épicerie sèche"),
    ("EP-007", "Concentré tomate 4/4 x6",    "Conserves"),
    ("EP-008", "Tomates pelées 4/4 x6",      "Conserves"),
    ("BO-001", "Coca-Cola 33cl x24",         "Boissons sans alcool"),
    ("BO-002", "Eau minérale 1.5L x6",       "Boissons sans alcool"),
    ("BO-003", "Jus orange 1L x6",           "Boissons sans alcool"),
    ("BO-004", "Thé menthe 100g x12",        "Boissons chaudes"),
    ("BO-005", "Café arabica 1kg x6",        "Boissons chaudes"),
    ("HY-001", "Liquide vaisselle 5L",       "Hygiène entretien"),
    ("HY-002", "Sopalin x12",                "Hygiène entretien"),
]

CUSTOMERS = [
    "Restaurant Le Tagine",
    "Kebab du Stade",
    "Épicerie Atlas",
    "Hôtel Mercure Bobigny",
    "Traiteur Oriental",
    "Boulangerie El Andalous",
    "Pizzeria Vesuvio",
]

# coefficient saisonnier annuel par catégorie. >1 = pic en été, <1 = pic en hiver.
def month_factor(category: str, month: int) -> float:
    if "Boissons sans alcool" in category:  # pic été
        return 1.0 + 0.6 * (1 if month in (6, 7, 8) else 0)
    if "Charcuterie" in category:           # pic été (BBQ) + petit pic Noël
        return 1.0 + 0.4 * (1 if month in (6, 7, 8) else 0) + 0.2 * (1 if month == 12 else 0)
    if "Boissons chaudes" in category:      # pic hiver
        return 1.0 + 0.4 * (1 if month in (11, 12, 1, 2) else 0)
    if "Œufs" in category or "Crémerie" in category:
        return 1.0  # stable
    return 1.0 + 0.15 * (1 if month in (6, 7, 12) else 0)


def base_qty(sku: str) -> tuple[float, float]:
    """Renvoie (moyenne_journaliere, prix_unitaire) par SKU."""
    family = sku[:2]
    base = {
        "VF": (18, 12),
        "VI": (12, 28),
        "PO": (6, 35),
        "PR": (14, 14),
        "EP": (20, 9),
        "BO": (35, 7),
        "HY": (4, 18),
    }[family]
    return base[0] * (0.6 + random.random()), base[1] * (0.8 + 0.4 * random.random())


def generate() -> pd.DataFrame:
    start = date(2024, 1, 1)
    end = date.today()

    skus = [(c[0], c[1], c[2], *base_qty(c[0])) for c in CATALOG]

    rows: list[dict] = []
    d = start
    day_index = 0
    while d <= end:
        dow = d.weekday()
        month = d.month
        year_growth = 1.0 + 0.06 * (d.year - 2024)  # +6% par an
        weekend_boost = 1.25 if dow in (4, 5) else 1.0  # vendredi-samedi

        for sku, name, cat, base, price in skus:
            mfact = month_factor(cat, month)
            mu = base * weekend_boost * mfact * year_growth
            if random.random() < 0.1:  # 10% de jours sans vente pour ce SKU
                continue
            qty = max(1, int(random.gauss(mu, mu * 0.25)))
            unit_price = round(price * (0.95 + random.random() * 0.1), 2)
            rows.append({
                "Date": d,
                "Code": sku,
                "Produit": name,
                "Catégorie": cat,
                "Quantité": qty,
                "Prix Unitaire": unit_price,
                "Client": random.choice(CUSTOMERS),
            })
        day_index += 1
        d += timedelta(days=1)
    return pd.DataFrame(rows)


def main() -> None:
    out_dir = Path(__file__).resolve().parents[2] / "data" / "samples"
    out_dir.mkdir(parents=True, exist_ok=True)
    df = generate()
    out = out_dir / "ventes_synthetic.xlsx"
    df.to_excel(out, index=False, sheet_name="Ventes")
    print(f"OK — {len(df):,} lignes écrites dans {out}")


if __name__ == "__main__":
    main()
