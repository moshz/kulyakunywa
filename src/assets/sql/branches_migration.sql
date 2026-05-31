-- =====================================================================
--  Branch/Location Management Migration
-- ---------------------------------------------------------------------
--  Adds support for multiple branches/locations per tenant with
--  subscription-based limits.
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
--  Branches table
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.branches (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  name          text not null,
  address       text,
  phone         text,
  email         text,
  is_main_branch boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  
  -- Ensure only one main branch per tenant
  constraint unique_main_branch_per_tenant 
    exclude (tenant_id with =) where (is_main_branch = true)
);

create index if not exists branches_tenant_idx on public.branches(tenant_id);
create index if not exists branches_active_idx on public.branches(tenant_id, is_active) where is_active = true;

-- ─────────────────────────────────────────────────────────────────────
--  Update existing tables to reference branches
-- ─────────────────────────────────────────────────────────────────────

-- Add branch_id to bar_tables
alter table public.bar_tables 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists bar_tables_branch_idx on public.bar_tables(branch_id);

-- Add branch_id to drinks (menu items can be branch-specific)
alter table public.drinks 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists drinks_branch_idx on public.drinks(branch_id);

-- Add branch_id to tabs
alter table public.tabs 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists tabs_branch_idx on public.tabs(branch_id);

-- Add branch_id to orders
alter table public.orders 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists orders_branch_idx on public.orders(branch_id);

-- Add branch_id to service_requests
alter table public.service_requests 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists service_requests_branch_idx on public.service_requests(branch_id);

-- Add branch_id to payments
alter table public.payments 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

create index if not exists payments_branch_idx on public.payments(branch_id);

-- ─────────────────────────────────────────────────────────────────────
--  Update plans table to include branch limits
-- ─────────────────────────────────────────────────────────────────────
alter table public.plans 
add column if not exists max_branches integer;

-- Update existing plans with branch limits
update public.plans set max_branches = 1 where id = 'trial';
update public.plans set max_branches = 2 where id = 'basic';
update public.plans set max_branches = null where id = 'premium'; -- unlimited

-- ─────────────────────────────────────────────────────────────────────
--  Helper functions
-- ─────────────────────────────────────────────────────────────────────

-- Function to get branch count for a tenant
create or replace function public.get_branch_count(_tenant_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $
  select count(*)::integer
  from public.branches
  where tenant_id = _tenant_id and is_active = true
$;

-- Function to check if tenant can add more branches
create or replace function public.can_add_branch(_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select 
    case 
      when p.max_branches is null then true -- unlimited (premium)
      else public.get_branch_count(_tenant_id) < p.max_branches
    end
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.tenant_id = _tenant_id
$;

-- Function to create a branch with validation
create or replace function public.create_branch(
  _tenant_id uuid,
  _name text,
  _address text default null,
  _phone text default null,
  _email text default null,
  _is_main_branch boolean default false
) returns public.branches
language plpgsql
security definer
set search_path = public
as $
declare
  _branch public.branches;
  _can_add boolean;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  -- Check if user has permission (admin or manager)
  if not public.has_role(auth.uid(), _tenant_id, 'admin') 
     and not public.has_role(auth.uid(), _tenant_id, 'manager') then
    raise exception 'insufficient permissions';
  end if;

  -- Check subscription limits (unless it's the first branch)
  select public.can_add_branch(_tenant_id) into _can_add;
  if not _can_add and public.get_branch_count(_tenant_id) > 0 then
    raise exception 'branch limit reached for current subscription plan';
  end if;

  -- If this is the first branch for the tenant, make it the main branch
  if public.get_branch_count(_tenant_id) = 0 then
    _is_main_branch := true;
  end if;

  insert into public.branches (
    tenant_id, name, address, phone, email, is_main_branch, is_active
  ) values (
    _tenant_id, _name, _address, _phone, _email, _is_main_branch, true
  ) returning * into _branch;

  return _branch;
end $;

-- ─────────────────────────────────────────────────────────────────────
--  Data migration: Create main branch for existing tenants
-- ─────────────────────────────────────────────────────────────────────
do $migration$
begin
  -- Create main branch for each existing tenant that doesn't have one
  insert into public.branches (tenant_id, name, is_main_branch, is_active, created_at, updated_at)
  select 
    t.id,
    t.name || ' - Main Location',
    true,
    true,
    t.created_at,
    now()
  from public.tenants t
  where not exists (
    select 1 from public.branches b where b.tenant_id = t.id
  );

  -- Update existing tables to reference the main branch
  -- Update bar_tables
  update public.bar_tables 
  set branch_id = b.id
  from public.branches b
  where public.bar_tables.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.bar_tables.branch_id is null;

  -- Update drinks
  update public.drinks 
  set branch_id = b.id
  from public.branches b
  where public.drinks.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.drinks.branch_id is null;

  -- Update tabs
  update public.tabs 
  set branch_id = b.id
  from public.branches b
  where public.tabs.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.tabs.branch_id is null;

  -- Update orders
  update public.orders 
  set branch_id = b.id
  from public.branches b
  where public.orders.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.orders.branch_id is null;

  -- Update service_requests
  update public.service_requests 
  set branch_id = b.id
  from public.branches b
  where public.service_requests.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.service_requests.branch_id is null;

  -- Update payments
  update public.payments 
  set branch_id = b.id
  from public.branches b
  where public.payments.tenant_id = b.tenant_id 
    and b.is_main_branch = true
    and public.payments.branch_id is null;
end $migration$;

-- ─────────────────────────────────────────────────────────────────────
--  RLS Policies for branches
-- ─────────────────────────────────────────────────────────────────────
alter table public.branches enable row level security;

-- Users can view branches for tenants they belong to
create policy "Users can view tenant branches"
  on public.branches for select
  using (
    public.is_member_of(auth.uid(), tenant_id) or 
    public.is_super_admin(auth.uid())
  );

-- Admins and managers can manage branches
create policy "Admins and managers can manage branches"
  on public.branches for all
  using (
    public.has_role(auth.uid(), tenant_id, 'admin') or
    public.has_role(auth.uid(), tenant_id, 'manager') or
    public.is_super_admin(auth.uid())
  );

-- ─────────────────────────────────────────────────────────────────────
--  Triggers
-- ─────────────────────────────────────────────────────────────────────

-- Update updated_at timestamp
drop trigger if exists set_updated_at_branches on public.branches;
create trigger set_updated_at_branches 
  before update on public.branches
  for each row execute function public.tg_set_updated_at();