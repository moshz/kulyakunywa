# Customer Access Fix

## Problem
Customers scanning QR codes to access the menu and place orders are getting stuck on the loading screen. The issue is that the database has Row Level Security (RLS) policies that only allow authenticated users who are members of a tenant to access the necessary tables.

## Root Cause
The current RLS policies on these tables require authentication:
- `bar_tables` - Customers need to read table information
- `drinks` - Customers need to read the menu
- `tenants` - Customers need to read business information
- `venue_profiles` - Customers need to read venue settings
- `tabs` - Customers need to create and manage their tabs
- `orders` - Customers need to place and track orders
- `service_requests` - Customers need to request service (water, bill, etc.)

However, customers are anonymous users (not authenticated) and are not members of the tenant.

## Solution
The `customer_access_fix.sql` file adds anonymous access policies for customer-facing operations while maintaining security for staff operations.

### What the fix does:
1. **Read-only access** for menu and venue data (bar_tables, drinks, tenants, venue_profiles)
2. **Full access** for customer operations (tabs, orders, service_requests)
3. **Conditional access** for drinks (only shows available items)
4. **Preserves existing security** for authenticated staff users

### Security Considerations:
- Anonymous users can only see available drinks (not all menu items)
- Existing tenant member policies still apply for authenticated users
- Staff operations remain secure and isolated by tenant
- Customer operations are isolated by tenant_id in the application layer

## How to Apply
Run the SQL in `customer_access_fix.sql` against your Supabase database:

1. Open Supabase SQL Editor
2. Copy and paste the contents of `customer_access_fix.sql`
3. Execute the SQL

## Alternative Approaches
If you prefer more restrictive access, you could:
1. Create SECURITY DEFINER functions for customer operations
2. Use API routes with server-side authentication
3. Implement a customer authentication system

However, the current approach is the most straightforward and follows common patterns for customer-facing applications.

## Testing
After applying the fix:
1. Test QR code scanning from an incognito browser
2. Verify customers can view the menu
3. Verify customers can place orders
4. Verify service requests work
5. Ensure staff operations still work normally