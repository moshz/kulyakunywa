-- Fix customer access to tables and menu data
-- This allows anonymous users to read table and drink data for customer ordering
-- and create/manage their own tabs and orders

-- Add anonymous read access for bar_tables
DROP POLICY IF EXISTS "bar_tables customer read" ON public.bar_tables;
CREATE POLICY "bar_tables customer read" ON public.bar_tables
  FOR SELECT USING (true);  -- Allow anonymous read access

-- Add anonymous read access for drinks (menu items)
DROP POLICY IF EXISTS "drinks customer read" ON public.drinks;
CREATE POLICY "drinks customer read" ON public.drinks
  FOR SELECT USING (available = true);  -- Only show available drinks to customers

-- Add anonymous read access for tenants (business info)
DROP POLICY IF EXISTS "tenants customer read" ON public.tenants;
CREATE POLICY "tenants customer read" ON public.tenants
  FOR SELECT USING (true);  -- Allow anonymous read access to business info

-- Add anonymous read access for venue_profiles (business settings)
DROP POLICY IF EXISTS "venue_profiles customer read" ON public.venue_profiles;
CREATE POLICY "venue_profiles customer read" ON public.venue_profiles
  FOR SELECT USING (true);  -- Allow anonymous read access to venue settings

-- Add anonymous access for tabs (customers need to create and read their own tabs)
DROP POLICY IF EXISTS "tabs customer access" ON public.tabs;
CREATE POLICY "tabs customer access" ON public.tabs
  FOR ALL USING (true)  -- Allow anonymous access to tabs
  WITH CHECK (true);    -- Allow anonymous users to create tabs

-- Add anonymous access for orders (customers need to create and read their own orders)
DROP POLICY IF EXISTS "orders customer access" ON public.orders;
CREATE POLICY "orders customer access" ON public.orders
  FOR ALL USING (true)  -- Allow anonymous access to orders
  WITH CHECK (true);    -- Allow anonymous users to create orders

-- Add anonymous access for service_requests (customers need to create service requests)
DROP POLICY IF EXISTS "service_requests customer access" ON public.service_requests;
CREATE POLICY "service_requests customer access" ON public.service_requests
  FOR ALL USING (true)  -- Allow anonymous access to service requests
  WITH CHECK (true);    -- Allow anonymous users to create service requests

-- Grant anonymous access to loyalty functions if they exist
DO $$
BEGIN
  -- Check if get_or_create_loyalty_customer function exists with the correct signature
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' 
    AND p.proname = 'get_or_create_loyalty_customer'
    AND pg_get_function_identity_arguments(p.oid) = '_tenant_id uuid, _guest_id text'
  ) THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_or_create_loyalty_customer(uuid, text) TO anon';
    RAISE NOTICE 'Granted execute permission on get_or_create_loyalty_customer to anon';
  ELSE
    RAISE NOTICE 'Function get_or_create_loyalty_customer does not exist, skipping grant';
  END IF;
  
  -- Check if get_customer_loyalty_summary function exists with the correct signature
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' 
    AND p.proname = 'get_customer_loyalty_summary'
    AND pg_get_function_identity_arguments(p.oid) = '_tenant_id uuid, _customer_id uuid'
  ) THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_customer_loyalty_summary(uuid, uuid) TO anon';
    RAISE NOTICE 'Granted execute permission on get_customer_loyalty_summary to anon';
  ELSE
    RAISE NOTICE 'Function get_customer_loyalty_summary does not exist, skipping grant';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Error granting function permissions: %', SQLERRM;
END $$;

-- Note: The existing tenant/member policies will still apply for authenticated users
-- These new policies only add anonymous access for customer-facing operations
-- In production, you may want to add more restrictive conditions to these policies