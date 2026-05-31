# Branches 404 Error Fix

## Problem
The application was showing a recurring 404 error: "Failed to load branches" because the `BranchContext` was trying to query a `branches` table that didn't exist in the database.

## Root Cause
The branches functionality was implemented in a separate migration file (`src/assets/sql/branches_migration.sql`) but was never integrated into the main database schema (`src/assets/sql/schema.sql`). This meant that:

1. New databases created from `schema.sql` didn't have the branches table
2. The `BranchContext` component was trying to query a non-existent table
3. This caused 404 errors and prevented the application from loading properly

## Solution
I've implemented a comprehensive fix that includes:

### 1. Updated Main Schema (`src/assets/sql/schema.sql`)
- Added the complete branches table definition
- Added branch_id columns to related tables (bar_tables, drinks, tabs, orders, etc.)
- Added max_branches column to plans table
- Updated subscription plans with branch limits:
  - Trial: 1 branch
  - Basic: 2 branches  
  - Premium: unlimited branches
- Added RLS (Row Level Security) policies for branches
- Updated the `create_tenant_with_admin` function to automatically create a main branch
- Added branches to the updated_at trigger system

### 2. Enhanced Error Handling (`src/context/BranchContext.tsx`)
- Added graceful fallback when branches table doesn't exist
- Better error messages for users
- Proper handling of database migration states

### 3. Migration Script for Existing Databases
Created `src/assets/sql/add_branches_to_existing_db.sql` for databases that need to be updated with branches functionality.

## Database Schema Changes

### New Tables
```sql
-- Branches table
create table public.branches (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  name          text not null,
  address       text,
  phone         text,
  email         text,
  is_main_branch boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
```

### Updated Tables
- `plans`: Added `max_branches` column
- `bar_tables`: Added `branch_id` column
- `drinks`: Added `branch_id` column
- `tabs`: Added `branch_id` column
- `orders`: Added `branch_id` column
- `service_requests`: Added `branch_id` column
- `payments`: Added `branch_id` column

### New Functions
- `get_branch_count(_tenant_id uuid)`: Returns active branch count for a tenant
- `can_add_branch(_tenant_id uuid)`: Checks if tenant can add more branches based on subscription
- `create_branch(...)`: Creates a new branch with validation

## How to Apply the Fix

### For New Databases
Simply run the updated `src/assets/sql/schema.sql` file. It now includes all branches functionality.

### For Existing Databases
Run the migration script:
```sql
-- Apply this to existing databases
\i src/assets/sql/add_branches_to_existing_db.sql
```

Or copy and paste the contents of `add_branches_to_existing_db.sql` into your Supabase SQL editor.

## Verification
After applying the fix:

1. The 404 "Failed to load branches" error should be resolved
2. Each tenant will have a main branch automatically created
3. Branch functionality will work according to subscription limits
4. The application should load without errors

## Branch Limits by Plan
- **Trial**: 1 branch (7 days)
- **Basic**: 2 branches (50,000 UGX/month)
- **Premium**: Unlimited branches (85,000 UGX/month)

## Files Modified
1. `src/assets/sql/schema.sql` - Added complete branches functionality
2. `src/context/BranchContext.tsx` - Enhanced error handling
3. `src/assets/sql/add_branches_to_existing_db.sql` - New migration script
4. `BRANCHES_404_FIX.md` - This documentation

## TypeScript Types
The existing `Branch` interface in `src/types/tenant.ts` already matches the database schema perfectly, so no TypeScript changes were needed.