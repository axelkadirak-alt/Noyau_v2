-- Noyau_v2 — schéma initial (cible grossiste)
-- TimescaleDB activé pour les hypertables de séries temporelles (ventes, stock_movements)

CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================================
-- Référentiels
-- =====================================================================

CREATE TABLE organizations (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email           TEXT NOT NULL UNIQUE,
    full_name       TEXT,
    role            TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner','admin','member')),
    password_hash   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE warehouses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    code            TEXT NOT NULL,
    address         TEXT,
    UNIQUE (organization_id, code)
);

CREATE TABLE product_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    parent_id       UUID REFERENCES product_categories(id) ON DELETE SET NULL,
    UNIQUE (organization_id, name)
);

CREATE TABLE products (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    sku                 TEXT NOT NULL,
    ean                 TEXT,
    name                TEXT NOT NULL,
    category_id         UUID REFERENCES product_categories(id) ON DELETE SET NULL,
    unit                TEXT NOT NULL DEFAULT 'unit',          -- unit, kg, l, palette, carton...
    units_per_carton    INT,
    weight_kg           NUMERIC(10,3),
    perishable          BOOLEAN NOT NULL DEFAULT FALSE,
    shelf_life_days     INT,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (organization_id, sku)
);

CREATE TABLE suppliers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    contact_email   TEXT,
    contact_phone   TEXT,
    lead_time_days  INT NOT NULL DEFAULT 7,
    min_order_eur   NUMERIC(12,2),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (organization_id, name)
);

CREATE TABLE supplier_products (
    supplier_id     UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id)  ON DELETE CASCADE,
    cost_eur        NUMERIC(12,4) NOT NULL,
    moq             INT NOT NULL DEFAULT 1,                  -- min order qty
    pack_size       INT NOT NULL DEFAULT 1,
    is_preferred    BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (supplier_id, product_id)
);

CREATE TABLE customers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    customer_type   TEXT,                                    -- resto, epicerie, hotel, particulier...
    siret           TEXT,
    city            TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (organization_id, name)
);

-- =====================================================================
-- Stock (snapshot courant) + lots
-- =====================================================================

CREATE TABLE inventory_lots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id    UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    batch_number    TEXT,
    quantity        NUMERIC(14,3) NOT NULL DEFAULT 0,
    cost_eur_unit   NUMERIC(12,4),
    received_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at      DATE
);

CREATE INDEX idx_inventory_lots_product ON inventory_lots (product_id, warehouse_id);
CREATE INDEX idx_inventory_lots_expires ON inventory_lots (expires_at) WHERE expires_at IS NOT NULL;

-- Vue agrégée du stock actuel par SKU/entrepôt (lecture rapide pour le dashboard)
CREATE OR REPLACE VIEW v_current_stock AS
SELECT
    organization_id,
    product_id,
    warehouse_id,
    SUM(quantity)                                     AS quantity_on_hand,
    MIN(expires_at) FILTER (WHERE quantity > 0)       AS next_expiry,
    AVG(cost_eur_unit)                                AS avg_cost
FROM inventory_lots
GROUP BY organization_id, product_id, warehouse_id;

-- =====================================================================
-- Séries temporelles (Timescale hypertables)
-- =====================================================================

CREATE TABLE sales (
    id              UUID NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    sold_at         TIMESTAMPTZ NOT NULL,
    customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
    product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id    UUID REFERENCES warehouses(id) ON DELETE SET NULL,
    quantity        NUMERIC(14,3) NOT NULL,
    unit_price_eur  NUMERIC(12,4) NOT NULL,
    discount_eur    NUMERIC(12,4) NOT NULL DEFAULT 0,
    channel         TEXT,
    PRIMARY KEY (id, sold_at)
);
SELECT create_hypertable('sales', 'sold_at', chunk_time_interval => INTERVAL '7 days');
CREATE INDEX idx_sales_product_time ON sales (product_id, sold_at DESC);
CREATE INDEX idx_sales_org_time     ON sales (organization_id, sold_at DESC);

CREATE TABLE stock_movements (
    id              UUID NOT NULL DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL,
    occurred_at     TIMESTAMPTZ NOT NULL,
    product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id    UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    movement_type   TEXT NOT NULL CHECK (movement_type IN ('receipt','sale','transfer_in','transfer_out','adjustment','waste','return')),
    quantity        NUMERIC(14,3) NOT NULL,                 -- signé : + entrée, - sortie
    reference       TEXT,                                   -- num BL, num commande, num facture
    PRIMARY KEY (id, occurred_at)
);
SELECT create_hypertable('stock_movements', 'occurred_at', chunk_time_interval => INTERVAL '7 days');
CREATE INDEX idx_movements_product ON stock_movements (product_id, occurred_at DESC);

-- =====================================================================
-- Commandes d'achat
-- =====================================================================

CREATE TYPE po_status AS ENUM ('draft','sent','confirmed','partially_received','received','cancelled');

CREATE TABLE purchase_orders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    supplier_id     UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    warehouse_id    UUID NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    status          po_status NOT NULL DEFAULT 'draft',
    ordered_at      TIMESTAMPTZ,
    expected_at     TIMESTAMPTZ,
    received_at     TIMESTAMPTZ,
    total_eur       NUMERIC(14,2),
    notes           TEXT,
    created_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE purchase_order_lines (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id   UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity_ordered    NUMERIC(14,3) NOT NULL,
    quantity_received   NUMERIC(14,3) NOT NULL DEFAULT 0,
    unit_cost_eur       NUMERIC(12,4) NOT NULL
);

-- =====================================================================
-- Forecasts & suggestions de réassort (sortie des jobs ML)
-- =====================================================================

CREATE TABLE forecasts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id        UUID REFERENCES warehouses(id) ON DELETE CASCADE,
    forecast_date       DATE NOT NULL,
    horizon_days        INT NOT NULL,
    predicted_demand    NUMERIC(14,3) NOT NULL,
    lower_bound         NUMERIC(14,3),
    upper_bound         NUMERIC(14,3),
    model_name          TEXT NOT NULL,
    model_version       TEXT NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_forecasts_lookup ON forecasts (product_id, forecast_date, horizon_days);

CREATE TYPE reorder_reason AS ENUM ('below_safety_stock','stockout_risk','seasonal_uptick','expiring_soon','manual');

CREATE TABLE reorder_suggestions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    product_id          UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    warehouse_id        UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    supplier_id         UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    suggested_qty       NUMERIC(14,3) NOT NULL,
    reason              reorder_reason NOT NULL,
    days_of_cover       NUMERIC(8,2),
    forecast_id         UUID REFERENCES forecasts(id) ON DELETE SET NULL,
    status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','accepted','rejected','converted')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_reorder_open ON reorder_suggestions (organization_id, status, created_at DESC);
