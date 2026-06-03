.PHONY: help up down logs reset seed test fmt api web psql

help:
	@echo "Noyau_v2 — commandes principales"
	@echo "  make up        Démarre Postgres+Timescale, Redis, API, web (docker)"
	@echo "  make down      Stoppe tout"
	@echo "  make logs      Suit les logs api+web"
	@echo "  make reset     Reset complet de la DB (drop + reseed)"
	@echo "  make psql      Ouvre un shell psql"
	@echo "  make api       Lance l'API en local sans docker (nécessite uv)"
	@echo "  make web       Lance le front en local sans docker"
	@echo "  make fmt       Format ruff (backend)"

up:
	docker compose -f infra/docker-compose.yml up -d --build

down:
	docker compose -f infra/docker-compose.yml down

logs:
	docker compose -f infra/docker-compose.yml logs -f api web

reset:
	docker compose -f infra/docker-compose.yml down -v
	docker compose -f infra/docker-compose.yml up -d --build

psql:
	docker exec -it noyau_db psql -U noyau -d noyau

api:
	cd backend && uv run uvicorn app.main:app --reload --port 8000

web:
	cd frontend && npm run dev

fmt:
	cd backend && ruff check --fix . && ruff format .
