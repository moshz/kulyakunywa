# Multi-Branch Implementation Guide

## Overview

This implementation adds comprehensive multi-branch/location support to Bar OS with subscription-based limits. Users can manage multiple business locations with different access levels based on their subscription tier.

## Subscription-Based Branch Limits

### **Free Trial**
- **1 Branch** maximum
- Full access to all premium features
- 7-day trial period

### **Basic Plan** 
- **2 Branches** maximum
- Perfect for small businesses with a second location
- UGX 50,000/month

### **Premium Plan**
- **Unlimited Branches**
- Ideal for multi-location businesses and franchises
- Cross-branch reporting and analytics
- UGX 85,000/month

## Key Features Implemented

### 1. **Branch Management System**
- Create, edit, and delete branches
- Main branch designation (cannot be deleted)
- Branch-specific information (address, phone, email)
- Active/inactive status management

### 2. **Subscription-Based Access Control**
- Real-time limit checking
- Upgrade prompts when limits reached
- Graceful degradation for over-limit scenarios

### 3. **Branch Switching**
- Easy branch selection via dropdown
- Persistent branch selection per tenant
- Visual indicators for current and main branches

### 4. **Data Isolation**
- Branch-specific tables, menus, orders
- Proper data segregation between locations
- Cross-branch reporting for Premium users

## Implementation Details

### Files Created

#### 1. **Database Schema** (`src/assets/sql/branches_migration.sql`)
- `branches` table with proper constraints
- Foreign key relationships to existing tables
- RLS policies for security
- Helper functions for limit checking
- Data migration for existing tenants

#### 2. **Type Definitions** 
- **`src/types/tenant.ts`** - Added `Branch` interface
- **`src/types/subscription.ts`** - Added `maxBranches` to plans

#### 3. **Context Management** (`src/context/BranchContext.tsx`)
- Branch state management
- CRUD operations with validation
- Subscription limit enforcement
- Persistent branch selection

#### 4. **UI Components**
- **`src/components/branches/BranchManager.tsx`** - Full branch management interface
- **`src/components/branches/BranchSwitcher.tsx`** - Branch selection dropdown
- **`src/components/subscription/BranchLimitGate.tsx`** - Subscription gate component

#### 5. **Pages**
- **`src/pages/Branches.tsx`** - Branch management page
- Added route to **`src/App.tsx`**

### Database Structure

```sql
-- Branches table
create table public.branches (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id),
  name          text not null,
  address       text,
  phone         text,
  email         text,
  is_main_branch boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Foreign keys added to existing tables
ALTER TABLE bar_tables ADD COLUMN branch_id uuid REFERENCES branches(id);
ALTER TABLE drinks ADD COLUMN branch_id uuid REFERENCES branches(id);
ALTER TABLE tabs ADD COLUMN branch_id uuid REFERENCES branches(id);
ALTER TABLE orders ADD COLUMN branch_id uuid REFERENCES branches(id);
-- ... and more
```

### Context Architecture

```typescript
interface BranchContextType {
  branches: Branch[];
  currentBranch: Branch | null;
  isLoading: boolean;
  canAddBranch: boolean;
  branchLimit: number | null;
  
  switchBranch: (branchId: string) => void;
  createBranch: (input: BranchInput) => Promise<Branch>;
  updateBranch: (id: string, updates: Partial<Branch>) => Promise<void>;
  deleteBranch: (id: string) => Promise<void>;
}
```

## User Experience Flow

### Branch Creation Flow
1. **Check Limits** → Validate subscription allows new branch
2. **Create Form** → Enter branch details (name, address, phone, email)
3. **Validation** → Server-side limit checking
4. **Success** → Branch created and becomes available for selection

### Branch Switching Flow
1. **Branch Selector** → Dropdown showing all available branches
2. **Selection** → Click to switch to different branch
3. **Context Update** → All data filtered to selected branch
4. **Persistence** → Selection saved for next session

### Subscription Limit Handling
1. **Real-time Checking** → Limits checked before actions
2. **Upgrade Prompts** → Clear messaging when limits reached
3. **Graceful Degradation** → Existing branches remain accessible
4. **Visual Indicators** → Clear display of current usage vs limits

## Security Implementation

### Row Level Security (RLS)
```sql
-- Users can only see branches for their tenants
CREATE POLICY "Users can view tenant branches"
  ON branches FOR SELECT
  USING (is_member_of(auth.uid(), tenant_id));

-- Only admins/managers can manage branches
CREATE POLICY "Admins and managers can manage branches"
  ON branches FOR ALL
  USING (has_role(auth.uid(), tenant_id, 'admin') OR 
         has_role(auth.uid(), tenant_id, 'manager'));
```

### Subscription Validation
- Server-side limit checking in database functions
- Real-time validation in UI components
- Graceful error handling for limit violations

## UI/UX Features

### Professional Design
- **Consistent Branding** - Matches existing Bar OS design
- **Intuitive Navigation** - Easy branch switching in header
- **Clear Feedback** - Visual indicators for limits and status
- **Responsive Layout** - Works on all device sizes

### Branch Management Interface
- **Grid Layout** - Visual cards for each branch
- **Quick Actions** - Edit, delete, and switch actions
- **Status Indicators** - Main branch, active status badges
- **Form Validation** - Real-time validation and error handling

### Subscription Integration
- **Limit Display** - Clear indication of usage vs limits
- **Upgrade Prompts** - Professional upgrade messaging
- **Feature Gates** - Smooth blocking of over-limit actions

## Data Migration Strategy

### Existing Tenant Migration
```sql
-- Create main branch for existing tenants
INSERT INTO branches (tenant_id, name, is_main_branch, is_active)
SELECT id, name || ' - Main Location', true, true
FROM tenants
WHERE NOT EXISTS (SELECT 1 FROM branches WHERE tenant_id = tenants.id);

-- Update existing data to reference main branch
UPDATE bar_tables SET branch_id = (
  SELECT id FROM branches 
  WHERE tenant_id = bar_tables.tenant_id AND is_main_branch = true
) WHERE branch_id IS NULL;
```

### Backward Compatibility
- All existing data automatically assigned to main branch
- No disruption to current operations
- Gradual migration approach

## Performance Considerations

### Database Optimization
- **Proper Indexing** - Indexes on tenant_id, branch_id, is_active
- **Efficient Queries** - Optimized branch filtering
- **Connection Pooling** - Efficient database connections

### Frontend Optimization
- **Context Optimization** - Memoized values and callbacks
- **Lazy Loading** - Branch data loaded on demand
- **Caching Strategy** - Persistent branch selection

## Monitoring and Analytics

### Usage Metrics
- **Branch Creation Rate** - Track adoption of multi-branch features
- **Subscription Upgrades** - Monitor limit-driven upgrades
- **Branch Activity** - Usage patterns across branches

### Performance Monitoring
- **Query Performance** - Monitor branch-filtered queries
- **User Experience** - Track branch switching performance
- **Error Rates** - Monitor limit violation attempts

## Future Enhancements

### Phase 2 Features
- **Cross-Branch Reporting** - Consolidated analytics across branches
- **Branch-Specific Staff** - Staff assigned to specific branches
- **Inventory Management** - Branch-specific inventory tracking
- **Franchise Management** - Advanced multi-location features

### Advanced Features
- **Branch Templates** - Quick setup for new branches
- **Bulk Operations** - Manage multiple branches simultaneously
- **Branch Hierarchies** - Parent-child branch relationships
- **Geographic Features** - Map integration and location services

## Testing Strategy

### Unit Tests
- Branch CRUD operations
- Subscription limit validation
- Context state management
- UI component behavior

### Integration Tests
- End-to-end branch creation flow
- Subscription upgrade scenarios
- Data migration validation
- Cross-branch data isolation

### User Acceptance Testing
- Branch management workflows
- Subscription limit scenarios
- Performance under load
- Mobile responsiveness

## Deployment Considerations

### Database Migration
1. **Backup Current Data** - Full database backup before migration
2. **Run Migration Script** - Execute branches_migration.sql
3. **Validate Data Integrity** - Verify all existing data properly migrated
4. **Update Application** - Deploy new code with branch support

### Rollback Strategy
- **Database Rollback** - Revert schema changes if needed
- **Feature Flags** - Disable branch features if issues arise
- **Data Recovery** - Restore from backup if corruption occurs

## Conclusion

This multi-branch implementation provides a scalable, subscription-aware system for managing multiple business locations. The architecture supports growth from single-location businesses to multi-branch enterprises while maintaining clear subscription boundaries and professional user experience.

The implementation follows best practices for security, performance, and user experience while providing a solid foundation for future enhancements. The subscription-based limits create clear upgrade paths and revenue opportunities while ensuring users get appropriate value for their plan level.