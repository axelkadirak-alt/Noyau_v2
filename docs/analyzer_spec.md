# Analyzer — Spec

Module `backend/app/analyzer/` : pipeline Python autonome qui lit un fichier Excel de ventes et produit un plan de commandes opérationnel.

Pensé pour :
- Tourner localement en CLI (`python -m app.analyzer.cli ventes.xlsx`)
- Être exposé via l'API FastAPI (`POST /api/analyze/upload`)
- Travailler en mode batch (un Excel à la fois, pas du temps réel)
- Optimiser les tokens LLM : pandas fait 99 % du boulot, le LLM ne voit que des agrégats

---

## Format Excel supporté

Une feuille avec au minimum ces colonnes (la détection est insensible à la casse et aux accents) :

| Cible          | Synonymes acceptés                                                    | Obligatoire |
|----------------|-----------------------------------------------------------------------|:---:|
| `date`         | date, datevente, jour, datetransaction, datemvt, date_facture          | ✅ |
| `sku`          | sku, code, codearticle, ref, codeproduit, ean, codebarre               | — |
| `product_name` | produit, designation, libelle, article, nomproduit, description        | ✅ |
| `category`     | categorie, famille, rayon, sousfamille, groupe, departement, type      | — |
| `quantity`     | quantite, qte, qty, volume, qtevendue, nombre                          | ✅ |
| `unit_price_eur` | prixunitaire, puht, pu, prix, tarif, prixunit, pttc                  | — |
| `customer`     | client, customer, acheteur, destinataire, raisonsociale, nomclient     | — |

Si l'en-tête ne matche pas l'auto-mapping, le caller doit fournir un `mapping_override` (futur : LLM call pour mapper). En attendant, `IngestError` est levée avec la liste des colonnes vues.

---

## Pipeline

```
xlsx
  └─ ingest.read_excel               normalise colonnes, parse dates & qty
       └─ enrich.add_features        year/quarter/month/week/dow, dlc_class
            └─ analyze.run_full_analysis   stats pandas pures
                 └─ reorder_rules.build_actions   plan de réassort
                      └─ narrate.summarize        (optionnel) résumé LLM
                           └─ AnalyzerReport (Pydantic)
```

---

## Règles métier DLC

La classe DLC est inférée du nom de catégorie via une table de mots-clés (`enrich.DLC_RULES`).
Ordre de priorité : premier match gagne.

| Classe DLC  | Mots-clés (exemples)                                  | Cadence commande | Horizon |
|-------------|-------------------------------------------------------|------------------|:---:|
| `short`     | frais, viande, volaille, poisson, charcuterie, yaourt, fruits/légumes frais, pâtisserie | hebdo            | 7 j  |
| `medium`    | fromage (hors coupe), lait, œuf, crème, surgelé, plat   | bi-mensuel       | 14 j |
| `long`      | épicerie, conserve, huile, riz, pâtes, farine, sucre, boisson, eau, soda, hygiène | mensuel          | 30 j |
| `unknown`   | (aucun match)                                          | bi-mensuel       | 14 j |

**Tu veux affiner ?** Édite `backend/app/analyzer/enrich.py:DLC_RULES`. Les règles sont déterministes, pas de magie.

---

## Calcul de la quantité suggérée

```
suggested_qty = avg_daily_qty_last_30d × horizon × (1 + safety_buffer)
```

- `horizon` : 7 / 14 / 30 j selon la classe DLC
- `safety_buffer` : 0.10 par défaut, **0.30 si seasonality_score > 0.6** (produits volatils)

Priorisation (`priority`) :
- **1 — critique** : DLC courte + tendance > +15 %
- **2 — important** : DLC courte standard, ou moyenne en hausse
- **3 — à planifier** : DLC longue, ou en chute

---

## LLM — pourquoi Gemini Flash par défaut

Le seul endroit où on appelle un LLM est `narrate.summarize`, et **on ne lui envoie jamais le DataFrame brut** : uniquement un objet JSON d'agrégats (~1k tokens d'input, ~500 d'output).

| Modèle | Pourquoi |
|---|---|
| **`gemini/gemini-2.5-flash`** ✅ défaut | Vitesse, 1M tokens de contexte, $0.075/M input, excellent pour data analysis |
| `anthropic/claude-haiku-4-5` | Bon fallback. Plus cher mais qualité narrative supérieure |
| `groq/llama-3.3-70b-versatile` | Ultra rapide mais moins fiable sur du structuré |
| `openai/gpt-4o-mini` | OK fallback, $0.15/M input |

Switch via env var `ANALYZER_LLM_MODEL`. Wrapper : `llm.py` (LiteLLM).

**Pas d'API key configurée** → l'analyzer dégrade automatiquement vers un résumé textuel basique (cf. `narrate._fallback_summary`). Le pipeline ne crashe jamais à cause du LLM.

### Estimation coût par analyse

| Élément | Tokens | Coût Gemini Flash |
|---|---|---|
| Narrative input  | ~1000  | $0.000075 |
| Narrative output | ~500   | $0.000150 |
| **Total**        | ~1500  | **~$0.0002** |

Soit ~$0.07 pour 350 analyses/mois. Négligeable.

---

## Sortie : `AnalyzerReport`

Pydantic, sérialisé en JSON par FastAPI. Champs principaux :

- `period_covered`, `rows_ingested`
- `categories: list[CategorySnapshot]` — totaux, DLC, YoY
- `top_products` / `flop_products: list[ProductSnapshot]`
- `heatmap_monthly: list[HeatmapCell]` — pour la viz catégorie × mois
- `seasonality: SeasonalityPattern` — coefficients DOW + month
- `reorder_actions_this_week: list[ReorderAction]`
- `reorder_actions_next_two_weeks: list[ReorderAction]`
- `narrative: str | None` — résumé LLM ou fallback
- `llm_model_used: str | None`

---

## CLI

```bash
python -m app.analyzer.cli data/uploads/ventes_2024_2025_2026.xlsx
# → écrit data/uploads/ventes_2024_2025_2026_report.json
# → résume dans stdout
```

Options :
- `--sheet 0|1|"NomFeuille"`
- `--no-llm` : skip l'appel LLM (utile en dev / sans clé)
- `--out report.json`

---

## API

```http
POST /api/analyze/upload
Content-Type: multipart/form-data
file=<ventes.xlsx>
?llm=true&sheet=0
```

Réponse : `AnalyzerReport` complet.

Erreurs :
- **422** : colonnes essentielles introuvables → renvoie `seen_columns`
- **500** : crash pipeline → renvoie la trace

---

## Tests futurs (V1)

- Sample synthétique généré : `data/samples/sales_synthetic.xlsx` (à créer)
- pytest sur `ingest._auto_map`, `enrich._classify_dlc`, `reorder_rules.build_actions`
- Snapshot du `AnalyzerReport` sur le sample

---

## Limites assumées V0

- Pas d'auth — l'endpoint est ouvert (cohérent avec le reste de Noyau_v2 V0)
- Pas de persistance en DB — les analyses sont stockées en fichiers JSON dans `data/outputs/`. La V1 les écrira en `forecasts` / `reorder_suggestions` une fois le multi-tenant en place
- Pas de mapping LLM en V0 — si l'auto-mapping échoue, le caller doit fournir le mapping manuellement
- Pas de gestion des unités : la `quantity` est traitée comme un float homogène
