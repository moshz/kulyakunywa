-- =====================================================================
--  Simple Multi-Tenant Isolation Migration (Step by Step)
-- ---------------------------------------------------------------------
--  Run these commands one by one if the full migration fails
-- =====================================================================

-- Step 1: Remove restrictive phone constraint
ALTER TABLE public.loyalty_customers 
DROP CONSTRAINT IF EXISTS loyalty_customers_tenant_id_phone_key;

-- Step 2: Add flexible indexing for phone lookups
CREATE INDEX IF NOT EXISTS loyalty_customers_tenant_phone_idx 
ON public.loyalty_customers(tenant_id, phone) 
WHERE phone IS NOT NULL;

-- Step 3: Add product import tracking columns
ALTER TABLE public.drinks 
ADD COLUMN IF NOT EXISTS import_source TEXT;

ALTER TABLE public.drinks 
ADD COLUMN IF NOT EXISTS import_batch_id TEXT;

ALTER TABLE public.drinks 
ADD COLUMN IF NOT EXISTS imported_at TIMESTAMPTZ;

-- Step 4: Add index for import tracking
CREATE INDEX IF NOT EXISTS drinks_import_batch_idx 
ON public.drinks(tenant_id, import_batch_id) 
WHERE import_batch_id IS NOT NULL;

-- Step 5: Add global customer hash column (optional for analytics)
ALTER TABLE public.loyalty_customers 
ADD COLUMN IF NOT EXISTS global_customer_hash TEXT;

-- Step 6: Add index for global customer analytics
CREATE INDEX IF NOT EXISTS loyalty_customers_global_hash_idx 
ON public.loyalty_customers(global_customer_hash) 
WHERE global_customer_hash IS NOT NULL;

-- Step 7: Verify RLS policies exist (these should already be in place)
-- If not, uncomment and run these:

/*
-- Drinks isolation policy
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

-- Loyalty customers isolation policy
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

-- Loyalty ledger isolation policy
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
*/

-- Step 8: Verification queries
-- Run these to verify the migration worked:

-- Check that phone constraint is removed (should return 0 rows)
SELECT conname FROM pg_constraint 
WHERE conname = 'loyalty_customers_tenant_id_phone_key';

-- Check new columns exist
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'drinks' 
AND column_name IN ('import_source', 'import_batch_id', 'imported_at');

SELECT column_name FROM information_schema.columns 
WHERE table_name = 'loyalty_customers' 
AND column_name = 'global_customer_hash';

-- Check indexes exist
SELECT indexname FROM pg_indexes 
WHERE tablename IN ('drinks', 'loyalty_customers')
AND indexname LIKE '%tenant%';

-- Test: Same phone can exist across tenants (should work now)
-- This is just a test - don't run in production with real data
/*
INSERT INTO public.loyalty_customers (tenant_id, guest_id, phone, points_balance, total_spent, visits, created_at, updated_at)
VALUES 
  ('test-tenant-1', 'guest1', '+256701234567', 100, 50000, 5, NOW(), NOW()),
  ('test-tenant-2', 'guest1', '+256701234567', 50, 25000, 2, NOW(), NOW())
ON CONFLICT DO NOTHING;

-- Verify separate records exist
SELECT tenant_id, phone, points_balance FROM public.loyalty_customers 
WHERE phone = '+256701234567';

-- Clean up test data
DELETE FROM public.loyalty_customers WHERE tenant_id LIKE 'test-tenant-%';
*/

-- Migration complete!
SELECT 'Multi-tenant isolation migration completed successfully!' as status;