-- =====================================================================
--  Enhanced Multi-Tenant Isolation Migration
-- ---------------------------------------------------------------------
--  This migration enhances the existing tenant isolation to ensure:
--  1. Products imported by one business are only visible to that business
--  2. Customer loyalty points are completely isolated per business
--  3. Same customer can have different loyalty accounts per business
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
--  1. Enhanced Loyalty Customer Constraints
-- ─────────────────────────────────────────────────────────────────────

-- Drop the existing phone constraint that prevents same customer across tenants
ALTER TABLE public.loyalty_customers 
DROP CONSTRAINT IF EXISTS loyalty_customers_tenant_id_phone_key;

-- Keep the guest_id constraint per tenant (device-specific)
-- This ensures one guest_id per tenant but allows same person across tenants
-- The unique constraint on (tenant_id, guest_id) remains as it should

-- Add a new index for efficient phone lookups within tenant
CREATE INDEX IF NOT EXISTS loyalty_customers_tenant_phone_idx 
ON public.loyalty_customers(tenant_id, phone) 
WHERE phone IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
--  2. Enhanced Customer Identity Management
-- ─────────────────────────────────────────────────────────────────────

-- Add a global customer identifier for analytics (optional)
-- This allows tracking the same person across businesses for business intelligence
-- while keeping loyalty points completely separate
ALTER TABLE public.loyalty_customers 
ADD COLUMN IF NOT EXISTS global_customer_hash TEXT;

-- Create index for global customer analytics (optional)
CREATE INDEX IF NOT EXISTS loyalty_customers_global_hash_idx 
ON public.loyalty_customers(global_customer_hash) 
WHERE global_customer_hash IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
--  3. Enhanced Product Import Tracking
-- ─────────────────────────────────────────────────────────────────────

-- Add metadata to track product imports per tenant
ALTER TABLE public.drinks 
ADD COLUMN IF NOT EXISTS import_source TEXT,
ADD COLUMN IF NOT EXISTS import_batch_id TEXT,
ADD COLUMN IF NOT EXISTS imported_at TIMESTAMPTZ;

-- Index for import tracking
CREATE INDEX IF NOT EXISTS drinks_import_batch_idx 
ON public.drinks(tenant_id, import_batch_id) 
WHERE import_batch_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
--  4. Customer Loyalty Helper Functions
-- ─────────────────────────────────────────────────────────────────────

-- Function to safely create or get loyalty customer per tenant
CREATE OR REPLACE FUNCTION public.get_or_create_loyalty_customer(
  _tenant_id UUID,
  _guest_id TEXT,
  _phone TEXT DEFAULT NULL,
  _email TEXT DEFAULT NULL,
  _name TEXT DEFAULT NULL
) RETURNS public.loyalty_customers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _customer public.loyalty_customers;
  _global_hash TEXT;
BEGIN
  -- First try to find existing customer by guest_id
  SELECT * INTO _customer 
  FROM public.loyalty_customers 
  WHERE tenant_id = _tenant_id AND guest_id = _guest_id;
  
  IF _customer IS NOT NULL THEN
    -- Update customer info if provided
    IF _phone IS NOT NULL OR _email IS NOT NULL OR _name IS NOT NULL THEN
      UPDATE public.loyalty_customers 
      SET 
        phone = COALESCE(_phone, phone),
        email = COALESCE(_email, email),
        name = COALESCE(_name, name),
        updated_at = NOW()
      WHERE id = _customer.id
      RETURNING * INTO _customer;
    END IF;
    RETURN _customer;
  END IF;
  
  -- Generate global hash for analytics (optional)
  IF _phone IS NOT NULL THEN
    _global_hash := encode(digest(_phone, 'sha256'), 'hex');
  ELSIF _email IS NOT NULL THEN
    _global_hash := encode(digest(lower(_email), 'sha256'), 'hex');
  END IF;
  
  -- Create new customer
  INSERT INTO public.loyalty_customers (
    tenant_id, guest_id, phone, email, name, 
    global_customer_hash, created_at, updated_at
  ) VALUES (
    _tenant_id, _guest_id, _phone, _email, _name,
    _global_hash, NOW(), NOW()
  ) RETURNING * INTO _customer;
  
  RETURN _customer;
END $$;

-- Function to get customer loyalty summary per tenant
CREATE OR REPLACE FUNCTION public.get_customer_loyalty_summary(
  _tenant_id UUID,
  _customer_id UUID
) RETURNS TABLE (
  customer_id UUID,
  points_balance INTEGER,
  total_spent NUMERIC(14,2),
  visits INTEGER,
  last_visit TIMESTAMPTZ,
  tier_name TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    lc.id,
    lc.points_balance,
    lc.total_spent,
    lc.visits,
    lc.updated_at,
    CASE 
      WHEN lc.total_spent >= 500000 THEN 'VIP'
      WHEN lc.total_spent >= 200000 THEN 'Gold'
      WHEN lc.total_spent >= 50000 THEN 'Silver'
      ELSE 'Bronze'
    END as tier_name
  FROM public.loyalty_customers lc
  WHERE lc.tenant_id = _tenant_id AND lc.id = _customer_id;
END $$;

-- ─────────────────────────────────────────────────────────────────────
--  5. Product Import Helper Functions
-- ─────────────────────────────────────────────────────────────────────

-- Function to import products with proper tenant isolation
CREATE OR REPLACE FUNCTION public.import_products_batch(
  _tenant_id UUID,
  _products JSONB,
  _import_source TEXT DEFAULT 'catalog',
  _batch_id TEXT DEFAULT NULL
) RETURNS TABLE (
  imported_count INTEGER,
  skipped_count INTEGER,
  batch_id TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _product JSONB;
  _imported INTEGER := 0;
  _skipped INTEGER := 0;
  _final_batch_id TEXT;
BEGIN
  -- Generate batch ID if not provided
  _final_batch_id := COALESCE(_batch_id, 'batch_' || extract(epoch from now())::text);
  
  -- Process each product
  FOR _product IN SELECT jsonb_array_elements(_products)
  LOOP
    -- Check if product already exists for this tenant
    IF EXISTS (
      SELECT 1 FROM public.drinks 
      WHERE tenant_id = _tenant_id 
      AND name = (_product->>'name')
      AND category = (_product->>'category')::public.drink_category
    ) THEN
      _skipped := _skipped + 1;
      CONTINUE;
    END IF;
    
    -- Insert new product
    INSERT INTO public.drinks (
      tenant_id, name, category, price, description, image, abv,
      available, popular, import_source, import_batch_id, imported_at
    ) VALUES (
      _tenant_id,
      _product->>'name',
      (_product->>'category')::public.drink_category,
      (_product->>'price')::numeric(12,2),
      _product->>'description',
      COALESCE(_product->>'image', '🍹'),
      COALESCE((_product->>'abv')::numeric(4,2), 0),
      COALESCE((_product->>'available')::boolean, true),
      COALESCE((_product->>'popular')::boolean, false),
      _import_source,
      _final_batch_id,
      NOW()
    );
    
    _imported := _imported + 1;
  END LOOP;
  
  RETURN QUERY SELECT _imported, _skipped, _final_batch_id;
END $$;

-- ─────────────────────────────────────────────────────────────────────
--  6. Enhanced RLS Policies (Verification)
-- ─────────────────────────────────────────────────────────────────────

-- Ensure drinks are properly isolated (should already be in place)
DROP POLICY IF EXISTS "drinks_tenant_isolation" ON public.drinks;
CREATE POLICY "drinks_tenant_isolation" ON public.drinks
  FOR ALL USING (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  )
  WITH CHECK (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  );

-- Ensure loyalty customers are properly isolated (should already be in place)
DROP POLICY IF EXISTS "loyalty_customers_tenant_isolation" ON public.loyalty_customers;
CREATE POLICY "loyalty_customers_tenant_isolation" ON public.loyalty_customers
  FOR ALL USING (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  )
  WITH CHECK (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  );

-- Ensure loyalty ledger is properly isolated (should already be in place)
DROP POLICY IF EXISTS "loyalty_ledger_tenant_isolation" ON public.loyalty_ledger;
CREATE POLICY "loyalty_ledger_tenant_isolation" ON public.loyalty_ledger
  FOR ALL USING (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  )
  WITH CHECK (
    tenant_id IN (
      SELECT t.id FROM public.tenants t 
      WHERE public.is_member_of(auth.uid(), t.id)
    )
    OR public.is_super_admin(auth.uid())
  );

-- ─────────────────────────────────────────────────────────────────────
--  7. Analytics Views (Optional)
-- ─────────────────────────────────────────────────────────────────────

-- View for tenant-specific product analytics
CREATE OR REPLACE VIEW public.v_tenant_product_analytics AS
SELECT 
  d.tenant_id,
  d.category,
  COUNT(*) as product_count,
  COUNT(*) FILTER (WHERE d.available = true) as available_count,
  COUNT(*) FILTER (WHERE d.popular = true) as popular_count,
  AVG(d.price) as avg_price,
  COUNT(*) FILTER (WHERE d.import_source IS NOT NULL) as imported_count
FROM public.drinks d
GROUP BY d.tenant_id, d.category;

-- View for tenant-specific loyalty analytics  
CREATE OR REPLACE VIEW public.v_tenant_loyalty_analytics AS
SELECT 
  lc.tenant_id,
  COUNT(*) as total_customers,
  COUNT(*) FILTER (WHERE lc.points_balance > 0) as active_customers,
  SUM(lc.points_balance) as total_points_outstanding,
  SUM(lc.total_spent) as total_customer_spend,
  AVG(lc.total_spent) as avg_customer_spend,
  COUNT(*) FILTER (WHERE lc.total_spent >= 500000) as vip_customers,
  COUNT(*) FILTER (WHERE lc.total_spent >= 200000 AND lc.total_spent < 500000) as gold_customers,
  COUNT(*) FILTER (WHERE lc.total_spent >= 50000 AND lc.total_spent < 200000) as silver_customers
FROM public.loyalty_customers lc
GROUP BY lc.tenant_id;

-- =====================================================================
--  Migration Complete
-- =====================================================================

-- Add helpful comments
COMMENT ON FUNCTION public.get_or_create_loyalty_customer IS 
'Safely creates or retrieves a loyalty customer for a specific tenant. Allows same person to have different loyalty accounts per business.';

COMMENT ON FUNCTION public.import_products_batch IS 
'Imports products in batch with proper tenant isolation. Prevents duplicates and tracks import metadata.';

COMMENT ON VIEW public.v_tenant_product_analytics IS 
'Analytics view showing product distribution and pricing per tenant.';

COMMENT ON VIEW public.v_tenant_loyalty_analytics IS 
'Analytics view showing loyalty program performance per tenant.';