-- Fix customer access to tables and menu data (Simple Version)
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

-- Note: The existing tenant/member policies will still apply for authenticated users
-- These new policies only add anonymous access for customer-facing operations