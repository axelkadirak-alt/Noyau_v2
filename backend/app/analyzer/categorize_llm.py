"""Fallback LLM pour catégoriser les SKU que l'heuristique n'a pas reconnus.

L'heuristique `categorize.py` couvre ~90 % des lignes des exports grossistes TR.
Le résidu (~10 %) est une longue traîne de niches / marques mono-produit. Plutôt
que d'enfler indéfiniment la table de mots-clés, on délègue CE RÉSIDU au LLM :

  - on ne lui envoie QUE les noms distincts non classés (pas les 95k lignes) ;
  - on lui IMPOSE de choisir une catégorie de la liste connue (ou "Autre") ;
  - on en déduit la DLC nous-mêmes via `dlc_for_category` (cohérence garantie) ;
  - on CACHE le verdict sur disque par nom normalisé → les uploads suivants et
    les SKU récurrents ne re-paient jamais le LLM.

Sans clé API : no-op silencieux, le résidu reste « Non catégorisé ». Aucun crash."""

from __future__ import annotations

import json
import os
import unicodedata
from pathlib import Path

import pandas as pd

from app.analyzer.categorize import dlc_for_category, known_categories
from app.analyzer.llm import LlmUnavailable, call_json

# Cache partagé entre tous les uploads. Un SKU vu une fois n'est jamais re-soumis.
CACHE_PATH = Path(
    os.getenv(
        "ANALYZER_CAT_CACHE",
        Path(__file__).resolve().parents[3] / "data" / "category_cache.json",
    )
)

# Plafond de noms envoyés au LLM par run, garde-fou coût. Au-delà, le reste
# reste non classé (et sera traité au prochain run, par lots).
MAX_NAMES_PER_RUN = 400

# Taille d'un lot envoyé au LLM. Format compact (index->lettre) ≈ 10 tokens/produit,
# donc 60 produits ≈ 600 tokens de sortie, large sous le plafond.
BATCH_SIZE = 60
BATCH_MAX_TOKENS = 2000


def _norm_key(name: str) -> str:
    decomposed = unicodedata.normalize("NFKD", name.lower())
    kept = "".join(c for c in decomposed if c.isalnum() and not unicodedata.combining(c))
    return kept


def _load_cache() -> dict[str, str | None]:
    if CACHE_PATH.exists():
        try:
            return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return {}
    return {}


def _save_cache(cache: dict[str, str | None]) -> None:
    try:
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")
    except OSError:
        pass  # cache best-effort : un échec d'écriture ne doit pas casser l'analyse


SYSTEM_PROMPT = """Tu classes des produits d'épicerie/grossiste alimentaire turc dans des catégories.
Les noms sont souvent bilingues français/turc. Tu réponds UNIQUEMENT en JSON.
Pour chaque produit tu choisis EXACTEMENT UNE LETTRE de catégorie de la liste fournie.
Si aucune catégorie ne convient, utilise la lettre de "Autre". N'invente jamais de lettre hors liste."""


def _letter(idx: int) -> str:
    # A, B, ... Z, AA, AB… (assez large pour les ~17 catégories actuelles)
    return chr(65 + idx) if idx < 26 else chr(65 + idx // 26 - 1) + chr(65 + idx % 26)


def _build_prompt(names: list[str], categories: list[str]) -> tuple[str, dict[str, str]]:
    """Construit le prompt + le décodeur lettre->catégorie.

    Sortie compacte : on code chaque catégorie par une LETTRE et on demande au LLM
    une map {index: lettre}. ~10 tokens/produit au lieu de ~115, donc des lots de
    50+ produits tiennent largement sous le plafond de tokens (pas de troncature)."""
    letter_to_cat: dict[str, str] = {}
    lines = []
    for i, c in enumerate(categories):
        lt = _letter(i)
        letter_to_cat[lt] = c
        lines.append(f"{lt}. {c}")
    autre = _letter(len(categories))
    letter_to_cat[autre] = "Autre"
    lines.append(f"{autre}. Autre")

    items = "\n".join(f"{i}. {n}" for i, n in enumerate(names))
    prompt = (
        f"Catégories (lettre. nom) :\n" + "\n".join(lines) + "\n\n"
        f"Produits à classer :\n{items}\n\n"
        'Réponds en JSON compact, une map index->lettre. Exemple: {"0":"A","1":"C","2":"G"}'
    )
    return prompt, letter_to_cat


def fill_with_llm(df: pd.DataFrame, use_llm: bool = True) -> tuple[pd.DataFrame, int]:
    """Complète la colonne `category` (et `dlc_class`) pour les lignes non classées,
    via cache puis LLM. Renvoie (df, nb_skus_nouvellement_classés).

    Idempotent et défensif : sans résidu, sans clé API, ou si `use_llm=False`,
    renvoie le df inchangé (le cache est tout de même appliqué)."""
    out = df.copy()
    missing_mask = out["category"].isna()
    if not missing_mask.any():
        return out, 0

    cache = _load_cache()
    categories = known_categories()
    valid = set(categories)

    # 1) Appliquer le cache existant (gratuit, hors LLM)
    distinct = (
        out.loc[missing_mask, "product_name"].dropna().astype(str).unique().tolist()
    )
    resolved: dict[str, str] = {}
    uncached: list[str] = []
    for name in distinct:
        key = _norm_key(name)
        cached = cache.get(key)
        if cached is not None:
            if cached in valid:
                resolved[name] = cached
        else:
            uncached.append(name)

    # 2) Soumettre les non-cachés au LLM, PAR LOTS (si autorisé/dispo).
    # Un lot tronqué (JSON cassé) ne fait perdre que ce lot, pas tout le run.
    if use_llm and uncached:
        todo = uncached[:MAX_NAMES_PER_RUN]
        any_resolved = False
        for start in range(0, len(todo), BATCH_SIZE):
            batch = todo[start : start + BATCH_SIZE]
            prompt, letter_to_cat = _build_prompt(batch, categories)
            try:
                data = call_json(SYSTEM_PROMPT, prompt, max_tokens=BATCH_MAX_TOKENS)
            except LlmUnavailable:
                break  # pas de clé : inutile d'insister sur les lots suivants
            except RuntimeError:
                continue  # lot illisible : on passe au suivant
            for k, letter in data.items():
                try:
                    idx = int(k)
                except (TypeError, ValueError):
                    continue
                if idx < 0 or idx >= len(batch):
                    continue
                cat = letter_to_cat.get(str(letter).strip().upper())
                name = batch[idx]
                key = _norm_key(name)
                if cat and cat in valid:
                    resolved[name] = cat
                    cache[key] = cat
                else:  # "Autre", lettre inconnue : on mémorise pour ne pas re-payer
                    cache[key] = "Autre"
            any_resolved = True
        if any_resolved:
            _save_cache(cache)

    if not resolved:
        return out, 0

    # 3) Réécrire category + dlc_class pour les lignes résolues
    fill_cat = out["product_name"].map(resolved)
    apply_mask = missing_mask & fill_cat.notna()
    out.loc[apply_mask, "category"] = fill_cat[apply_mask].astype("string")
    out.loc[apply_mask, "dlc_class"] = (
        fill_cat[apply_mask].map(dlc_for_category).astype("string")
    )
    return out, len(resolved)
