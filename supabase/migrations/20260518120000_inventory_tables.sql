-- Inventory management: stock items, movements, drink recipes, and suppliers.
-- Apply: supabase db push  (or run in SQL editor)

-- 1. SUPPLIERS -------------------------------------------------------------

create table if not exists public.suppliers (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  name           text not null,
  contact_person text,
  phone          text,
  email          text,
  address        text,
  payment_terms  text,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.suppliers is 'Vendors that supply stock items';

-- 2. STOCK ITEMS -----------------------------------------------------------

create table if not exists public.stock_items (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  name          text not null,
  category      text not null,
  unit          text not null,
  current_stock numeric not null default 0,
  min_stock     numeric not null default 0,
  cost_price    numeric not null default 0,
  sku           text,
  supplier_id   uuid references public.suppliers(id) on delete set null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Selling price for direct-sale stock items (items without a menu recipe)
alter table public.stock_items add column if not exists price numeric;

comment on column public.stock_items.price is 'Selling price when sold directly (null = ingredient-only)';

-- Menu display fields — stock_items is now the single product catalog
alter table public.stock_items add column if not exists image            text;
alter table public.stock_items add column if not exists description      text;
alter table public.stock_items add column if not exists abv              numeric default 0;
alter table public.stock_items add column if not exists popular          boolean default false;
alter table public.stock_items add column if not exists available_for_sale boolean default false;
alter table public.stock_items add column if not exists menu_category    text;
alter table public.stock_items add column if not exists drink_id         uuid references public.drinks(id) on delete set null;

comment on column public.stock_items.image              is 'Emoji or image URL for menu display';
comment on column public.stock_items.description        is 'Menu item description';
comment on column public.stock_items.abv                is 'Alcohol by volume percentage';
comment on column public.stock_items.popular            is 'Starred as popular on menu';
comment on column public.stock_items.available_for_sale is 'When true, appears on the customer menu';
comment on column public.stock_items.menu_category      is 'DrinkCategory for menu grouping (Cocktails, Beer, etc.)';
comment on column public.stock_items.drink_id           is 'Link to the drinks record for backward compatibility';

create index if not exists idx_stock_items_available_for_sale on public.stock_items (available_for_sale) where available_for_sale = true;

comment on table  public.stock_items is 'Inventory items tracked per venue';
comment on column public.stock_items.category is 'One of: spirits, wine, beer, soft_drinks, juices, mixers, syrups, garnishes, dairy, ice, coffee, tea, snacks, food, packaging, cleaning, other';
comment on column public.stock_items.unit is 'One of: bottle, liter, ml, piece, kg, gram, case, box, can, pack';

-- 3. STOCK MOVEMENTS -------------------------------------------------------

create table if not exists public.stock_movements (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  stock_item_id uuid not null references public.stock_items(id) on delete cascade,
  type          text not null,
  quantity      numeric not null,
  unit_cost     numeric not null default 0,
  reference     text,
  note          text,
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users(id) on delete set null
);

comment on table  public.stock_movements is 'Every stock in/out event — purchase, consumption, wastage, adjustment, transfer';
comment on column public.stock_movements.type is 'One of: purchase_receipt, consumption, wastage, adjustment, transfer_in, transfer_out';

-- 4. DRINK RECIPES ---------------------------------------------------------

create table if not exists public.drink_recipes (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  drink_id      uuid not null references public.drinks(id) on delete cascade,
  stock_item_id uuid not null references public.stock_items(id) on delete cascade,
  quantity      numeric not null,
  waste_percent numeric not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table  public.drink_recipes is 'Bill of materials linking menu drinks to stock ingredients';

-- 5. PURCHASE ORDERS -------------------------------------------------------

create table if not exists public.purchase_orders (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  status      text not null default 'draft',
  notes       text,
  total       numeric not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table  public.purchase_orders is 'Purchase orders sent to suppliers';
comment on column public.purchase_orders.status is 'One of: draft, sent, received, cancelled';

create table if not exists public.purchase_order_items (
  id                uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  stock_item_id     uuid references public.stock_items(id) on delete set null,
  name              text not null,
  quantity          numeric not null,
  unit_cost         numeric not null default 0,
  total             numeric not null default 0
);

comment on table public.purchase_order_items is 'Line items within a purchase order';

-- INDEXES ------------------------------------------------------------------

create index if not exists idx_stock_items_tenant     on public.stock_items (tenant_id);
create index if not exists idx_stock_items_supplier   on public.stock_items (supplier_id);
create index if not exists idx_stock_items_category   on public.stock_items (category);

create index if not exists idx_stock_movements_tenant on public.stock_movements (tenant_id);
create index if not exists idx_stock_movements_item   on public.stock_movements (stock_item_id);

create index if not exists idx_drink_recipes_tenant   on public.drink_recipes (tenant_id);
create index if not exists idx_drink_recipes_drink    on public.drink_recipes (drink_id);
create index if not exists idx_drink_recipes_stock    on public.drink_recipes (stock_item_id);

create index if not exists idx_suppliers_tenant       on public.suppliers (tenant_id);

create index if not exists idx_purchase_orders_tenant   on public.purchase_orders (tenant_id);
create index if not exists idx_purchase_orders_supplier on public.purchase_orders (supplier_id);

create index if not exists idx_po_items_order            on public.purchase_order_items (purchase_order_id);
create index if not exists idx_po_items_stock            on public.purchase_order_items (stock_item_id);

-- UNIQUE CONSTRAINT for recipe upsert --------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'drink_recipes_tenant_drink_stock_key'
      and conrelid = 'public.drink_recipes'::regclass
  ) then
    alter table public.drink_recipes
      add constraint drink_recipes_tenant_drink_stock_key
      unique (tenant_id, drink_id, stock_item_id);
  end if;
end $$;

-- ROW LEVEL SECURITY -------------------------------------------------------

alter table public.stock_items     enable row level security;
alter table public.stock_movements enable row level security;
alter table public.drink_recipes   enable row level security;
alter table public.suppliers       enable row level security;

-- Stock items
drop policy if exists "stock_items select"       on public.stock_items;
drop policy if exists "stock_items insert"       on public.stock_items;
drop policy if exists "stock_items update"       on public.stock_items;
drop policy if exists "stock_items delete"       on public.stock_items;

create policy "stock_items select" on public.stock_items
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

create policy "stock_items insert" on public.stock_items
  for insert with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "stock_items update" on public.stock_items
  for update using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "stock_items delete" on public.stock_items
  for delete using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Stock movements
drop policy if exists "stock_movements select"   on public.stock_movements;
drop policy if exists "stock_movements insert"   on public.stock_movements;

create policy "stock_movements select" on public.stock_movements
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

create policy "stock_movements insert" on public.stock_movements
  for insert with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Drink recipes
drop policy if exists "drink_recipes select"     on public.drink_recipes;
drop policy if exists "drink_recipes insert"     on public.drink_recipes;
drop policy if exists "drink_recipes update"     on public.drink_recipes;
drop policy if exists "drink_recipes delete"     on public.drink_recipes;

create policy "drink_recipes select" on public.drink_recipes
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

create policy "drink_recipes insert" on public.drink_recipes
  for insert with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "drink_recipes update" on public.drink_recipes
  for update using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "drink_recipes delete" on public.drink_recipes
  for delete using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Suppliers
drop policy if exists "suppliers select"         on public.suppliers;
drop policy if exists "suppliers insert"         on public.suppliers;
drop policy if exists "suppliers update"         on public.suppliers;
drop policy if exists "suppliers delete"         on public.suppliers;

create policy "suppliers select" on public.suppliers
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

create policy "suppliers insert" on public.suppliers
  for insert with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "suppliers update" on public.suppliers
  for update using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "suppliers delete" on public.suppliers
  for delete using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Purchase orders
alter table public.purchase_orders      enable row level security;
alter table public.purchase_order_items enable row level security;

drop policy if exists "purchase_orders select" on public.purchase_orders;
drop policy if exists "purchase_orders insert" on public.purchase_orders;
drop policy if exists "purchase_orders update" on public.purchase_orders;
drop policy if exists "purchase_orders delete" on public.purchase_orders;

create policy "purchase_orders select" on public.purchase_orders
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

create policy "purchase_orders insert" on public.purchase_orders
  for insert with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "purchase_orders update" on public.purchase_orders
  for update using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

create policy "purchase_orders delete" on public.purchase_orders
  for delete using (
    public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Purchase order items follow parent order RLS via FK cascade; blanket tenant read
drop policy if exists "po_items select" on public.purchase_order_items;
drop policy if exists "po_items insert" on public.purchase_order_items;

create policy "po_items select" on public.purchase_order_items
  for select using (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id
      and (public.is_member_of(auth.uid(), po.tenant_id) or public.is_super_admin(auth.uid()))
    )
  );

create policy "po_items insert" on public.purchase_order_items
  for insert with check (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id
      and (public.has_role(auth.uid(), po.tenant_id, 'manager') or public.is_super_admin(auth.uid()))
    )
  );
