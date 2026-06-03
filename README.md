# Noyau_v2

**Plateforme d'optimisation de stock et d'analyse de trends pour grossistes** (cible MVP) puis supermarchés.

> Objectif métier : réduire les ruptures et le capital immobilisé en stock en s'appuyant sur la
> prévision de demande, les seuils de réassort dynamiques et le suivi des lots à DLC.

---

## Stack

| Couche      | Choix                                                    |
|-------------|----------------------------------------------------------|
| Frontend    | Next.js 16 + React 19, TailwindCSS, Recharts, SWR        |
| Backend     | FastAPI (Python 3.12), SQLAlchemy 2 async, asyncpg       |
| DB          | PostgreSQL 16 + TimescaleDB (hypertables `sales`, `stock_movements`) |
| Cache/queue | Redis 7                                                  |
| ML          | Baseline interne (DOW × moyenne mobile). Statsforecast prévu pour V2 |
| Orchestr.   | docker compose (dev), Railway visé (prod)                |

---

## Démarrage rapide

```bash
# 1. Lancer la stack complète (DB seedée automatiquement à la 1ère exécution)
make up

# 2. Vérifier
open http://localhost:3000        # frontend
open http://localhost:8000/docs   # API + Swagger

# 3. Calculer les suggestions de réassort
curl -X POST http://localhost:8000/api/forecast/reorder/refresh
```

URLs locales :
- Frontend : http://localhost:3000
- API : http://localhost:8000 (docs `/docs`, healthcheck `/health`)
- Postgres : `localhost:5433` user `noyau` / pwd `noyau_dev` / db `noyau`
- Redis : `localhost:6380`

### Ingestion de fichiers réels

Une fois la stack lancée, on peut tester l'ingestion avec les CSV d'exemple :

```bash
curl -F "file=@data/samples/sales.csv" http://localhost:8000/api/ingest/sales
curl -F "file=@data/samples/stock.csv" http://localhost:8000/api/ingest/stock
```

Format attendu : voir `backend/app/api/ingest.py`.

---

## Architecture

```
Noyau_v2/
├── backend/                    FastAPI app
│   ├── app/
│   │   ├── main.py            entrypoint + CORS + routers
│   │   ├── core/config.py     settings (pydantic-settings)
│   │   ├── db/                session async + Base SQLAlchemy
│   │   ├── models/            ORM (Organization, Product, Sale, …)
│   │   ├── schemas/           Pydantic I/O
│   │   ├── api/               routers REST
│   │   │   ├── products.py
│   │   │   ├── stock.py       → dashboard stock (vue temps réel)
│   │   │   ├── sales.py       → timeseries + top movers
│   │   │   ├── forecast.py    → forecast par SKU + suggestions
│   │   │   └── ingest.py      → upload CSV ventes / stock
│   │   └── services/
│   │       ├── forecasting.py baseline DOW × MA28
│   │       └── reorder.py     génération suggestions
│   ├── alembic/               migrations (à init au 1er ajout de modèle hors seed)
│   ├── pyproject.toml
│   └── Dockerfile
│
├── frontend/                   Next.js 16 (App Router)
│   ├── app/
│   │   ├── page.tsx           dashboard KPIs + top 10 réassort
│   │   ├── stock/             liste filtrée par criticité
│   │   ├── products/          référentiel
│   │   ├── sales/             timeseries + top movers
│   │   └── forecast/          réassort + bouton "Recalculer"
│   ├── components/            Sidebar, StatusBadge
│   ├── lib/                   api client + types
│   └── package.json
│
├── infra/
│   ├── docker-compose.yml     db (timescale) + redis + api + web
│   ├── init.sql               schéma complet (tables + hypertables + index + views)
│   └── seed.sql               1 organization fictive + 20 SKU + 120 jours de ventes
│
├── data/samples/              CSV d'exemple pour l'ingestion
├── docs/                      à venir
├── Makefile
└── README.md
```

---

## Schéma de données (résumé)

Entités principales :

- `organizations` (multi-tenant prêt mais non exposé en MVP)
- `users`, `warehouses`, `customers`, `suppliers`
- `products` ↔ `supplier_products` (cost, MOQ, pack, fournisseur préféré, lead time)
- `inventory_lots` (stock avec lot + DLC) → vue `v_current_stock`
- **hypertables** : `sales`, `stock_movements`
- `purchase_orders` + `purchase_order_lines`
- `forecasts`, `reorder_suggestions` (output ML)

Schéma complet → `infra/init.sql`.

---

## Algos en place

**Forecast — baseline V1** (`services/forecasting.py`)
- Moyenne mobile 28 jours sur les ventes par SKU
- Multiplicateur de saisonnalité hebdo (DOW)
- Intervalle de confiance ±1.96·σ
- Fallback automatique si historique < 28 jours
- Sera remplacé par `statsforecast` (AutoETS / SeasonalNaive / AutoARIMA) en batch nocturne dans V2

**Suggestions de réassort — V1** (`services/reorder.py`)
- `demande_prévue(lead_time + safety_days)` vs `stock_courant`
- Arrondi au `pack_size` du fournisseur préféré, respecte le `moq`
- Raison auto : `stockout_risk`, `below_safety_stock`, `expiring_soon`
- Régénération à chaque appel POST `/api/forecast/reorder/refresh`

**Statut de stock** (`api/stock.py`)
- `stockout` (qoh = 0)
- `expiring_soon` (DLC ≤ J+3)
- `low` (jours de couverture < 14)
- `overstock` (jours de couverture > 60)
- `ok` (le reste)

---

## Analyzer Excel (module batch)

Le module `backend/app/analyzer/` est un pipeline indépendant qui prend un fichier `.xlsx` de ventes et produit un plan de commandes opérationnel.

```bash
# CLI
python -m app.analyzer.cli data/uploads/ventes_2024_2025_2026.xlsx

# Génère d'abord un échantillon synthétique pour tester
python backend/scripts/gen_sample_excel.py

# API (à exposer via FastAPI)
curl -F "file=@data/samples/ventes_synthetic.xlsx" \
  "http://localhost:8000/api/analyze/upload?llm=false"
```

Sortie : un `AnalyzerReport` (Pydantic) avec catégories, top/flop produits, heatmap mensuelle, saisonnalité, et **plan de commandes pour cette semaine + 2 semaines suivantes**.

**LLM** : Gemini Flash par défaut via LiteLLM. Configurable via `ANALYZER_LLM_MODEL` + clé API correspondante. Sans clé → fallback texte automatique, pas de crash.

**Coût typique** : ~$0.0002 par analyse (1500 tokens). Voir [`docs/analyzer_spec.md`](docs/analyzer_spec.md).

UI Next.js : `/analyze` (upload + résultat).

**Guide utilisateur** (objectif, usage, avantages, limites) → [`docs/guide_utilisateur.md`](docs/guide_utilisateur.md).

---

## Roadmap

### V0 — scaffolding (cette livraison)
- [x] Structure repo + docker-compose + schéma DB seedé
- [x] API CRUD lecture + ingestion CSV
- [x] Forecast baseline + suggestions de réassort
- [x] Frontend : dashboard, stock, ventes/trends, réassort

### V1 — MVP utilisable (2-3 semaines)
- [ ] Auth JWT + multi-org (remplacer `get_current_org` shim)
- [ ] Migrations Alembic propres
- [ ] Mapper d'import (mapping colonnes CSV configurable depuis l'UI)
- [ ] Page détail produit : historique + forecast graphique + lots
- [ ] Worker Celery + Redis : recalcul nocturne des forecasts
- [ ] Tests pytest sur `services/`

### V2 — ML sérieux & intégrations (1-2 mois)
- [ ] Modèles statsforecast (ETS, ARIMA) + sélection auto par SKU (MAPE)
- [ ] Détection saisonnalité annuelle (mois, événements : Ramadan, fin d'année, été)
- [ ] Connecteurs ERP/caisse : Sage, Cegid, EBP, Lightspeed
- [ ] Génération automatique de PO PDF + envoi fournisseur
- [ ] Vue multi-entrepôts + transferts inter-sites
- [ ] Alertes Slack/email sur ruptures imminentes

### V3 — Différenciation
- [ ] Optimisation conjointe (assortment + pricing dynamique sur DLC courtes)
- [ ] Module supermarché (gestion linéaire, planogramme, multi-magasins)
- [ ] Marketplace fournisseurs intégrée (commande 1-clic)

---

## Décisions architecturales

- **TimescaleDB** plutôt que Postgres nu : `time_bucket()` natif et chunks compressés
  rendent triviales les requêtes d'agrégation 365j sur 100k+ SKU.
- **Baseline avant ML** : on shippe une logique simple mais visible (DOW × MA28) plutôt
  qu'un Prophet/ARIMA prématuré. Ça pose les contrats API et l'UX. Le passage à statsforecast
  ne touche que `services/forecasting.py`.
- **Multi-tenant prêt mais shimé** : toutes les tables ont déjà `organization_id`,
  les requêtes filtrent dessus, mais `get_current_org` retourne juste la 1ère org en DB
  tant qu'on n'a pas de besoin client réel. Le jour où on ouvre à un 2e client, on branche
  du JWT et c'est cohérent.
- **Pas d'Alembic au démarrage** : on s'appuie sur `init.sql` exécuté par Postgres
  au premier `up`. Dès qu'un modèle évolue → on init Alembic.

---

## Contacts

Owner : Axel Kadir
