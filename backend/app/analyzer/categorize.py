"""Inférence d'un LABEL de catégorie + classe DLC à partir du nom produit.

Beaucoup d'exports de nos grossistes turcs n'ont PAS de colonne catégorie
(ex. `satışlar.xlsx` : seulement `Ürün ismi`). Sans catégorie, tout finit
dans un unique bucket « Non catégorisé » classé en DLC `long` par défaut —
ce qui fausse les horizons de réassort (du frais traité comme de l'épicerie).

Ce module déduit une catégorie lisible depuis le libellé produit. Les noms
sont typiquement BILINGUES FR/TR ("Dilim Salam / Salami Tranche"), donc les
règles couvrent les deux langues. C'est volontairement HEURISTIQUE et
déterministe : pas de LLM, ça marche tout de suite, et ça reste éditable ici.

Pour affiner : ajoute/réordonne des règles dans CATEGORY_RULES. Premier match
gagne, donc place le plus spécifique en haut."""

from __future__ import annotations

import unicodedata

from app.analyzer.types import DlcClass

# (mots-clés, label catégorie, classe DLC).
# Mots-clés sans accents/minuscules. Bilingue FR/TR. ORDRE = priorité : le
# premier match l'emporte → mets le spécifique avant le générique.
CATEGORY_RULES: list[tuple[tuple[str, ...], str, DlcClass]] = [
    # --- Hors-produit : écritures comptables, pas du stock (DLC unknown) ---
    # En tête : un « NOTE DE DEBIT » ne doit jamais être réassorti.
    (("notededebit", "notedecredit", "noteded", "avoir", "ristourne",
      "remisefacture", "franco", "fraisdeport", "divers"),
     "Hors-produit / Divers", "unknown"),

    # --- Charcuterie / Şarküteri (DLC courte) ---
    (("salami", "salam", "sucuk", "soudjouk", "soujouk", "sosis", "saucisse",
      "saucisson", "jambon", "pastirma", "kavurma", "chorizo", "merguez",
      "mortadella", "bacon", "charcuterie", "sarkuteri"),
     "Charcuterie", "short"),

    # --- Yaourt & Ayran (DLC courte) ---
    (("ayran", "yaourt", "yogurt", "yogurt", "kefir"),
     "Yaourt & Ayran", "short"),

    # --- Boulangerie & Traiteur frais (DLC courte) ---
    # AVANT la crémerie : un börek/manti garni de fromage est une pâte fraîche,
    # pas un produit laitier — le contenant prime sur le fourrage.
    (("borek", "boregi", "beurek", "ekmek", "pide", "lavas", "lavash",
      "lahmacun", "simit", "pogaca", "boulette", "kofte", "boulgour", "bulgur",
      "manti", "yufka", "yuf", "brick", "kadayif", "tortilla", "durum",
      "wrap", "pain"),
     "Boulangerie & Traiteur frais", "short"),

    # --- Crémerie & Fromage (DLC moyenne) ---
    (("fromage", "peynir", "kasar", "kashkaval", "kaskaval", "feta",
      "mozzarella", "mascarpone", "ricotta", "labneh", "tereyag", "beurre",
      "kaymak", "crema", "krema", "creme", "lait", "sut", "sut "),
     "Crémerie & Fromage", "medium"),

    # --- Surgelés (DLC moyenne) ---
    (("surgele", "dondurma", "donmus", "frozen", "glace"),
     "Surgelés", "medium"),

    # --- Viennoiserie & Biscuiterie emballée (DLC longue) ---
    (("croissant", "gaufre", "gofret", "biscuit", "biskuvi", "wafer", "kek",
      "cake", "baklava", "gateau", "petitbeurre", "cracker", "kraker",
      "cookie", "kurabiye", "kandilsimidi"),
     "Viennoiserie & Biscuiterie", "long"),

    # --- Confiserie & Chocolat (DLC longue) ---
    (("chocolat", "cikolata", "bonbon", "lokum", "loukoum", "helva", "halva",
      "dragee", "nougat", "praline", "caramel", "toffix", "toffee", "toffe",
      "marshmallow", "guimauve", "gelifie", "bebeto", "chewinggum", "dragibus",
      "pismaniye", "barbeapapa"),
     "Confiserie & Chocolat", "long"),

    # --- Olives & Saumures / Turşu (DLC longue, bocaux) ---
    (("olive", "zeytin", "tursu", "cornichon", "saumure", "giardinera",
      "asmayaprak", "yaprak", "saumur", "capre"),
     "Olives & Saumures", "long"),

    # --- Miel & Confiture (DLC longue) ---
    (("miel", "confiture", "marmelade", "recel", "petekli", "petek"),
     "Miel & Confiture", "long"),

    # --- Conserves & Légumes secs (DLC longue) ---
    (("conserve", "konserve", "haslama", "nohut", "fasulye", "mercimek",
      "lentille", "poischiche", "haricot", "boitehaslama", "thon", "sardine",
      "maquereau", "pescamar", "petitpois", "pate", "ezme", "ezmesi"),
     "Conserves & Légumes secs", "long"),

    # --- Épicerie sèche : riz, pâtes, farine, aides pâtisserie (DLC longue) ---
    (("farine", "riz", "pirinc", "pates", "makarna", "semoule", "irmik",
      "couscous", "vermicelle", "sehriye", "cacao", "kakao", "levure",
      "maizena", "amidon"),
     "Épicerie sèche", "long"),

    # --- Huiles & Condiments (DLC longue) ---
    (("huile", "zeytinyag", "vinaigre", "sirke", "salca", "ketchup",
      "mayonnaise", "moutarde", "sauce", "tahin", "melasse", "pekmez"),
     "Huiles & Condiments", "long"),

    # --- Snacks & Graines (DLC longue) ---
    (("chips", "cips", "snack", "graines", "tournesol", "leblebi", "cerez",
      "kuruyemis", "fistik", "noix", "noisette", "amande", "pistache",
      "cacahuete", "datte", "tamr", "raisinsec", "abricotsec", "figue",
      "popcorn", "craquant"),
     "Snacks & Graines", "long"),

    # --- Boissons (DLC longue) ---
    (("cola", "soda", "limonade", "limonata", "boisson", "icecek", "jus",
      "nectar", "cay", "caykur", "ceylon", "thevert", "tisane", "infusion",
      "kahve", "cafe", "eau",
      "fresher", "poms", "hawai", "frutti"),  # marques jus client (Ozpa)
     "Boissons", "long"),

    # --- Sucre, Sel & Épices (DLC longue) ---
    (("sucre", "seker", "epice", "baharat", "poivre", "biber", "cumin",
      "paprika", "cannelle"),
     "Sucre, Sel & Épices", "long"),
    (("sel", "tuz"), "Sucre, Sel & Épices", "long"),  # mots courts -> token exact

    # --- Hygiène & Entretien (DLC longue) ---
    (("savon", "sabun", "lessive", "matik", "nettoyant", "detergent",
      "shampoing", "mouchoir", "papiertoilette", "essuie", "hygiene",
      "entretien", "javel", "lingette", "serviette", "aluminium", "sopa",
      "adoucissant", "yumusatici", "gobelet", "tetine", "assiette"),
     "Hygiène & Entretien", "long"),
]

# Mots-clés courts (<=3) matchés en TOKEN EXACT, pas en sous-chaîne, pour
# éviter "sel" dans "diesel" ou "tuz" dans "...tuzlu".
_SHORT_KW = {"sel", "tuz", "sut", "riz", "noix", "eau", "jus", "kek", "cay",
             "yuf", "the"}


def _norm(s: str) -> str:
    """minuscule + sans accents + alphanum/espaces, espaces collapsés.
    Déplie les ligatures œ/æ que NFKD ne décompose pas."""
    lowered = s.lower().replace("œ", "oe").replace("æ", "ae")
    decomposed = unicodedata.normalize("NFKD", lowered)
    kept = "".join(
        c if (c.isalnum() or c.isspace()) else " "
        for c in decomposed
        if not unicodedata.combining(c)
    )
    return " ".join(kept.split())


def infer_category(name: str | None) -> tuple[str | None, DlcClass]:
    """Renvoie (label_catégorie, classe_dlc) déduit du nom produit.
    (None, "unknown") si rien ne matche."""
    if not name or not isinstance(name, str):
        return None, "unknown"
    norm = _norm(name)
    if not norm:
        return None, "unknown"
    tokens = set(norm.split())
    joined = norm.replace(" ", "")
    for keywords, label, dlc in CATEGORY_RULES:
        for kw in keywords:
            if kw in _SHORT_KW or len(kw) <= 3:
                if kw in tokens:
                    return label, dlc
            elif kw in joined:
                return label, dlc
    return None, "unknown"


# Catégorie -> DLC canonique (1er label gagne). Sert au fallback LLM : on impose
# au modèle de choisir UNE catégorie de cette liste, et on en déduit la DLC nous-
# mêmes pour rester cohérent avec les règles heuristiques.
CATEGORY_DLC: dict[str, DlcClass] = {}
for _kws, _label, _dlc in CATEGORY_RULES:
    CATEGORY_DLC.setdefault(_label, _dlc)


def known_categories() -> list[str]:
    """Liste des labels de catégorie connus (hors « Hors-produit »)."""
    return [c for c in CATEGORY_DLC if c != "Hors-produit / Divers"]


def dlc_for_category(label: str | None) -> DlcClass:
    """DLC canonique d'un label connu ; classification heuristique sinon."""
    if label and label in CATEGORY_DLC:
        return CATEGORY_DLC[label]
    return "unknown"
