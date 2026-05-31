-- Add stock tracking columns to the drinks table
-- This consolidates inventory management into a single table

ALTER TABLE drinks
  ADD COLUMN IF NOT EXISTS unit TEXT,
  ADD COLUMN IF NOT EXISTS current_stock NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS min_stock NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sku TEXT;

-- Add an index for SKU lookups
CREATE INDEX IF NOT EXISTS idx_drinks_sku ON drinks(sku) WHERE sku IS NOT NULL;
