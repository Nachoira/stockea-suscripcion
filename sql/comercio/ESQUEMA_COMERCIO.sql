-- Esquema de la base de UN comercio (modo suscripción). Lo corre el panel /super al dar de alta.
-- No hace falta correrlo a mano.
-- ═══════════════════════════════════════════════════════════════════
-- SISTEMA DE GESTIÓN — Esquema completo (base nueva)
-- Pegar en Neon → SQL Editor → Run. Se puede correr más de una vez.
-- Crea todas las tablas y las categorías iniciales.
-- ═══════════════════════════════════════════════════════════════════

-- ─── Catálogo ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL UNIQUE,
  slug       VARCHAR(100) NOT NULL UNIQUE,
  icon       VARCHAR(10)  NOT NULL DEFAULT '📦',
  sort_order INT          NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subcategories (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(100) NOT NULL,
  category_id INT          NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  sort_order  INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (slug, category_id)
);

CREATE TABLE IF NOT EXISTS suppliers (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(255) NOT NULL,
  contact_name VARCHAR(255),
  whatsapp     VARCHAR(50),
  phone        VARCHAR(50),
  email        VARCHAR(255),
  cuit         VARCHAR(30),
  address      TEXT,
  notes        TEXT,
  active       BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id               SERIAL PRIMARY KEY,
  name             VARCHAR(255)  NOT NULL,
  description      TEXT,
  sku              VARCHAR(80),
  category_id      INT           NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  subcategory_id   INT           REFERENCES subcategories(id) ON DELETE SET NULL,
  supplier_id      INT           REFERENCES suppliers(id) ON DELETE SET NULL,
  cost_price       NUMERIC(12,2),
  price_retail     NUMERIC(12,2) NOT NULL DEFAULT 0,
  price_wholesale  NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock_quantity   INT           NOT NULL DEFAULT 0,
  min_stock        INT           NOT NULL DEFAULT 0,
  stock_level      VARCHAR(10)   NOT NULL DEFAULT 'alto' CHECK (stock_level IN ('alto','medio','bajo')),
  available        BOOLEAN       NOT NULL DEFAULT TRUE,
  featured         BOOLEAN       NOT NULL DEFAULT FALSE,
  is_offer         BOOLEAN       NOT NULL DEFAULT FALSE,
  is_new           BOOLEAN       NOT NULL DEFAULT FALSE,
  image_url        TEXT,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_products_sku ON products (sku) WHERE sku IS NOT NULL AND sku <> '';
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_supplier ON products (supplier_id);
CREATE INDEX IF NOT EXISTS idx_products_name     ON products (LOWER(name));

CREATE TABLE IF NOT EXISTS product_images (
  id         SERIAL PRIMARY KEY,
  product_id INT  NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url  TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images (product_id);

CREATE OR REPLACE FUNCTION update_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_products_updated ON products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Clientes ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(255) NOT NULL,
  phone         VARCHAR(50),
  email         VARCHAR(255),
  dni_cuit      VARCHAR(30),
  address       TEXT,
  city          VARCHAR(100),
  customer_type VARCHAR(20)  NOT NULL DEFAULT 'retail' CHECK (customer_type IN ('retail','wholesale')),
  notes         TEXT,
  active        BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers (phone);
DROP TRIGGER IF EXISTS trg_customers_updated ON customers;
CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Caja ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cash_sessions (
  id                SERIAL PRIMARY KEY,
  opening_amount    NUMERIC(12,2) NOT NULL DEFAULT 0,
  opened_by         TEXT,
  opened_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  status            VARCHAR(10)   NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  closed_at         TIMESTAMPTZ,
  closed_by         TEXT,
  expected_cash     NUMERIC(12,2),
  counted_cash      NUMERIC(12,2),
  difference        NUMERIC(12,2),
  expected_transfer NUMERIC(12,2),
  notes             TEXT
);
-- Una sola caja abierta a la vez
CREATE UNIQUE INDEX IF NOT EXISTS uq_cash_one_open ON cash_sessions ((status)) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_cash_sessions_opened ON cash_sessions (opened_at DESC);

CREATE TABLE IF NOT EXISTS cash_movements (
  id              SERIAL PRIMARY KEY,
  cash_session_id INT           REFERENCES cash_sessions(id) ON DELETE SET NULL,
  type            VARCHAR(10)   NOT NULL CHECK (type IN ('income','expense')),
  method          VARCHAR(20)   NOT NULL DEFAULT 'cash',
  amount          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  reason          TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cash_movements_created ON cash_movements (created_at);

-- ─── Ventas ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sales (
  id               SERIAL PRIMARY KEY,
  cash_session_id  INT           REFERENCES cash_sessions(id) ON DELETE SET NULL,
  customer_id      INT           REFERENCES customers(id) ON DELETE SET NULL,
  price_list       VARCHAR(20)   NOT NULL DEFAULT 'retail',
  subtotal         NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount         NUMERIC(12,2) NOT NULL DEFAULT 0,
  total            NUMERIC(12,2) NOT NULL DEFAULT 0,
  status           VARCHAR(12)   NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','voided')),
  notes            TEXT,
  seller_name      TEXT,
  void_reason      TEXT,
  voided_at        TIMESTAMPTZ,
  whatsapp_sent_at TIMESTAMPTZ,
  whatsapp_sent_to TEXT,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sales_created  ON sales (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales (customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_session  ON sales (cash_session_id);

CREATE TABLE IF NOT EXISTS sale_items (
  id           SERIAL PRIMARY KEY,
  sale_id      INT           NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id   INT           REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT          NOT NULL,
  quantity     INT           NOT NULL CHECK (quantity > 0),
  unit_price   NUMERIC(12,2) NOT NULL,
  subtotal     NUMERIC(12,2) NOT NULL,
  unit_cost    NUMERIC(12,2)
);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale    ON sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_product ON sale_items (product_id);

CREATE TABLE IF NOT EXISTS sale_payments (
  id      SERIAL PRIMARY KEY,
  sale_id INT           NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method  VARCHAR(20)   NOT NULL,
  amount  NUMERIC(12,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sale_payments_sale ON sale_payments (sale_id);

-- ─── Stock ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS stock_movements (
  id              SERIAL PRIMARY KEY,
  product_id      INT         REFERENCES products(id) ON DELETE CASCADE,
  quantity_change INT         NOT NULL,
  stock_before    INT,
  stock_after     INT,
  type            VARCHAR(30) NOT NULL,
  reference_id    INT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements (product_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stock_losses (
  id            SERIAL PRIMARY KEY,
  product_id    INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name  TEXT NOT NULL,
  quantity      INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost     NUMERIC(12,2),
  reason        TEXT NOT NULL CHECK (reason IN ('roto','devuelto','mal_estado','vencido','otro')),
  notes         TEXT,
  created_by    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  voided_at     TIMESTAMPTZ,
  voided_by     TEXT
);
CREATE INDEX IF NOT EXISTS idx_stock_losses_created ON stock_losses (created_at);

-- ─── Pedidos a proveedores (reposición) ─────────────────────────────
CREATE TABLE IF NOT EXISTS supplier_orders (
  id           SERIAL PRIMARY KEY,
  supplier_id  INT REFERENCES suppliers(id) ON DELETE SET NULL,
  status       VARCHAR(15) NOT NULL DEFAULT 'sent' CHECK (status IN ('draft','sent','received','cancelled')),
  message_text TEXT,
  notes        TEXT,
  sent_at      TIMESTAMPTZ,
  received_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_supplier_orders_status ON supplier_orders (status);

CREATE TABLE IF NOT EXISTS supplier_order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INT NOT NULL REFERENCES supplier_orders(id) ON DELETE CASCADE,
  product_id   INT REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT,
  quantity     INT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_supplier_order_items_order   ON supplier_order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_supplier_order_items_product ON supplier_order_items (product_id);

-- ─── Compras (facturas de proveedores) ──────────────────────────────
CREATE TABLE IF NOT EXISTS purchase_invoices (
  id               SERIAL PRIMARY KEY,
  supplier_id      INT REFERENCES suppliers(id) ON DELETE SET NULL,
  invoice_number   TEXT,
  invoice_date     DATE,
  total            NUMERIC(14,2) NOT NULL DEFAULT 0,
  status           VARCHAR(12)   NOT NULL DEFAULT 'confirmed',
  ai_raw           JSONB,
  notes            TEXT,
  confirmed_at     TIMESTAMPTZ,
  transport_cost   NUMERIC(12,2) NOT NULL DEFAULT 0,
  transport_in_cost BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_invoice_items (
  id              SERIAL PRIMARY KEY,
  invoice_id      INT NOT NULL REFERENCES purchase_invoices(id) ON DELETE CASCADE,
  product_id      INT REFERENCES products(id) ON DELETE SET NULL,
  raw_description TEXT,
  quantity        INT           NOT NULL DEFAULT 0,
  unit_cost       NUMERIC(14,4) NOT NULL DEFAULT 0,
  subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0,
  create_product  BOOLEAN       NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS idx_purchase_items_invoice ON purchase_invoice_items (invoice_id);

-- ─── Usuarios, configuración y seguridad ────────────────────────────
CREATE TABLE IF NOT EXISTS app_users (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL,
  display_name  VARCHAR(100) NOT NULL,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'vendedor' CHECK (role IN ('admin','vendedor')),
  active        BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_users_username ON app_users (LOWER(username));

CREATE TABLE IF NOT EXISTS business_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  count        INT         NOT NULL DEFAULT 1
);

-- ─── Categorías iniciales (se editan desde Artículos) ───────────────
INSERT INTO categories (name, slug, icon, sort_order) VALUES
  ('General', 'general', '📦', 1)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS ajustes_sistema (
  clave      TEXT PRIMARY KEY,
  valor      TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
