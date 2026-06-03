-- Données de démo : 1 grossiste fictif "Halal Express Distribution"
-- 1 entrepôt, ~20 produits, 3 fournisseurs, 5 clients, 120 jours de ventes.

DO $$
DECLARE
    v_org UUID;
    v_wh  UUID;
    v_user UUID;
    v_cat_epicerie UUID;
    v_cat_frais UUID;
    v_cat_boissons UUID;
    v_sup_metro UUID;
    v_sup_pomona UUID;
    v_sup_local UUID;
    v_cust_resto UUID;
    v_cust_kebab UUID;
    v_cust_epicerie UUID;
    v_cust_hotel UUID;
    v_cust_traiteur UUID;
    v_product UUID;
    v_sku TEXT;
    i INT;
    d DATE;
BEGIN
    INSERT INTO organizations (name, slug) VALUES ('Halal Express Distribution', 'halal-express')
        RETURNING id INTO v_org;

    INSERT INTO users (organization_id, email, full_name, role)
        VALUES (v_org, 'axel@noyau.dev', 'Axel Kadir', 'owner')
        RETURNING id INTO v_user;

    INSERT INTO warehouses (organization_id, name, code, address)
        VALUES (v_org, 'Entrepôt Aubervilliers', 'AUB1', '12 rue de la Plaine, 93300 Aubervilliers')
        RETURNING id INTO v_wh;

    INSERT INTO product_categories (organization_id, name) VALUES (v_org, 'Épicerie sèche')
        RETURNING id INTO v_cat_epicerie;
    INSERT INTO product_categories (organization_id, name) VALUES (v_org, 'Frais & surgelé')
        RETURNING id INTO v_cat_frais;
    INSERT INTO product_categories (organization_id, name) VALUES (v_org, 'Boissons')
        RETURNING id INTO v_cat_boissons;

    INSERT INTO suppliers (organization_id, name, lead_time_days, min_order_eur)
        VALUES (v_org, 'Metro Cash & Carry', 3, 500) RETURNING id INTO v_sup_metro;
    INSERT INTO suppliers (organization_id, name, lead_time_days, min_order_eur)
        VALUES (v_org, 'Pomona Terre Azur', 5, 800) RETURNING id INTO v_sup_pomona;
    INSERT INTO suppliers (organization_id, name, lead_time_days, min_order_eur)
        VALUES (v_org, 'Producteur Local Bio', 10, 300) RETURNING id INTO v_sup_local;

    INSERT INTO customers (organization_id, name, customer_type, city)
        VALUES (v_org, 'Restaurant Le Tagine', 'resto', 'Paris') RETURNING id INTO v_cust_resto;
    INSERT INTO customers (organization_id, name, customer_type, city)
        VALUES (v_org, 'Kebab du Stade', 'kebab', 'Saint-Denis') RETURNING id INTO v_cust_kebab;
    INSERT INTO customers (organization_id, name, customer_type, city)
        VALUES (v_org, 'Épicerie Atlas', 'epicerie', 'Aubervilliers') RETURNING id INTO v_cust_epicerie;
    INSERT INTO customers (organization_id, name, customer_type, city)
        VALUES (v_org, 'Hôtel Mercure Bobigny', 'hotel', 'Bobigny') RETURNING id INTO v_cust_hotel;
    INSERT INTO customers (organization_id, name, customer_type, city)
        VALUES (v_org, 'Traiteur Oriental', 'traiteur', 'Paris') RETURNING id INTO v_cust_traiteur;

    -- 20 produits réalistes
    FOR i IN 1..20 LOOP
        v_sku := 'SKU-' || lpad(i::text, 4, '0');
        INSERT INTO products (organization_id, sku, name, category_id, unit, units_per_carton, perishable, shelf_life_days)
        VALUES (
            v_org,
            v_sku,
            CASE i
                WHEN 1 THEN 'Huile d''olive vierge extra 5L'
                WHEN 2 THEN 'Riz basmati 5kg'
                WHEN 3 THEN 'Pois chiches secs 5kg'
                WHEN 4 THEN 'Lentilles vertes 5kg'
                WHEN 5 THEN 'Semoule moyenne 5kg'
                WHEN 6 THEN 'Sucre blanc 5kg'
                WHEN 7 THEN 'Farine T55 25kg'
                WHEN 8 THEN 'Concentré tomate 4/4'
                WHEN 9 THEN 'Tomates pelées 4/4'
                WHEN 10 THEN 'Olives noires sèches 5kg'
                WHEN 11 THEN 'Viande hachée 15% 5kg'
                WHEN 12 THEN 'Poulet entier 1.5kg'
                WHEN 13 THEN 'Merguez fraîches 5kg'
                WHEN 14 THEN 'Brick feuilles paquet 10'
                WHEN 15 THEN 'Fromage feta 1kg'
                WHEN 16 THEN 'Yaourt nature 1kg'
                WHEN 17 THEN 'Coca-Cola 33cl x24'
                WHEN 18 THEN 'Eau minérale 1.5L x6'
                WHEN 19 THEN 'Jus orange 1L x6'
                WHEN 20 THEN 'Thé à la menthe boîte 100g'
            END,
            CASE WHEN i BETWEEN 11 AND 16 THEN v_cat_frais
                 WHEN i BETWEEN 17 AND 19 THEN v_cat_boissons
                 ELSE v_cat_epicerie END,
            CASE WHEN i BETWEEN 17 AND 19 THEN 'pack' ELSE 'carton' END,
            CASE WHEN i BETWEEN 17 AND 19 THEN 24 ELSE 6 END,
            CASE WHEN i BETWEEN 11 AND 16 THEN TRUE ELSE FALSE END,
            CASE WHEN i BETWEEN 11 AND 16 THEN 7 ELSE 365 END
        );
    END LOOP;

    -- Lier chaque produit à un fournisseur préféré + cost
    INSERT INTO supplier_products (supplier_id, product_id, cost_eur, moq, pack_size, is_preferred)
    SELECT
        CASE WHEN p.name ILIKE '%poulet%' OR p.name ILIKE '%merguez%' OR p.name ILIKE '%hachée%' OR p.name ILIKE '%feta%' OR p.name ILIKE '%yaourt%'
                THEN v_sup_pomona
             WHEN p.name ILIKE '%bio%' THEN v_sup_local
             ELSE v_sup_metro END,
        p.id,
        round((random() * 30 + 5)::numeric, 2),
        CASE WHEN random() < 0.3 THEN 6 ELSE 1 END,
        CASE WHEN p.name ILIKE '%pack%' THEN 24 ELSE 6 END,
        TRUE
    FROM products p WHERE p.organization_id = v_org;

    -- Stock initial (1 lot par produit)
    INSERT INTO inventory_lots (organization_id, product_id, warehouse_id, batch_number, quantity, cost_eur_unit, expires_at)
    SELECT
        v_org,
        p.id,
        v_wh,
        'LOT-' || to_char(now(), 'YYYYMM') || '-' || substr(p.sku, 5),
        round((random() * 200 + 30)::numeric, 0),
        round((random() * 30 + 5)::numeric, 2),
        CASE WHEN p.perishable THEN (CURRENT_DATE + (random() * 10 + 2)::int)
             ELSE (CURRENT_DATE + 365) END
    FROM products p WHERE p.organization_id = v_org;

    -- 120 jours de ventes synthétiques avec saisonnalité hebdo
    FOR d IN SELECT generate_series(CURRENT_DATE - INTERVAL '120 days', CURRENT_DATE - INTERVAL '1 day', INTERVAL '1 day')::date LOOP
        FOR v_product IN SELECT id FROM products WHERE organization_id = v_org LOOP
            -- volume base 5-25, +30% le weekend, +60% pour boissons en été (juin-août)
            INSERT INTO sales (organization_id, sold_at, customer_id, product_id, warehouse_id, quantity, unit_price_eur, channel)
            SELECT
                v_org,
                d + (random() * INTERVAL '10 hours' + INTERVAL '8 hours'),
                (ARRAY[v_cust_resto, v_cust_kebab, v_cust_epicerie, v_cust_hotel, v_cust_traiteur])[ceil(random()*5)],
                v_product,
                v_wh,
                GREATEST(1, round(
                    (random() * 20 + 5)
                    * CASE WHEN EXTRACT(DOW FROM d) IN (5,6) THEN 1.3 ELSE 1.0 END
                    * CASE WHEN EXTRACT(MONTH FROM d) IN (6,7,8)
                                AND v_product IN (SELECT id FROM products WHERE category_id = v_cat_boissons)
                           THEN 1.6 ELSE 1.0 END
                )::numeric, 0),
                round((random() * 40 + 8)::numeric, 2),
                'B2B'
            WHERE random() < 0.7;  -- ~70% des produits vendus chaque jour
        END LOOP;
    END LOOP;

END $$;
