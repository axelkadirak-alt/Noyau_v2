import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analyze, forecast, ingest, products, sales, stock
from app.core.config import get_settings

settings = get_settings()

# CORS pilotable par env pour la prod (domaine Netlify). CORS_ORIGINS="*" en
# déploiement public de l'analyzer (pas de cookies/credentials → "*" est sûr).
# Sinon liste séparée par des virgules. Défaut local = front Next sur :3000.
_cors_env = os.getenv("CORS_ORIGINS", ",".join(settings.cors_origins))
_cors_origins = [o.strip() for o in _cors_env.split(",") if o.strip()]
_allow_all = _cors_origins == ["*"]


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield


app = FastAPI(
    title="Noyau v2 API",
    version="0.1.0",
    description="Stock optimization & demand forecasting for wholesalers",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=not _allow_all,  # "*" + credentials est invalide en CORS
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "env": settings.env}


app.include_router(products.router, prefix="/api")
app.include_router(stock.router, prefix="/api")
app.include_router(sales.router, prefix="/api")
app.include_router(forecast.router, prefix="/api")
app.include_router(ingest.router, prefix="/api")
app.include_router(analyze.router, prefix="/api")
