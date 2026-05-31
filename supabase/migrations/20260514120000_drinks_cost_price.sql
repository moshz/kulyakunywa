-- Optional cost of goods per menu item (tenant-isolated via existing RLS on public.drinks).
alter table public.drinks
  add column if not exists cost_price numeric;

comment on column public.drinks.cost_price is 'Business cost per unit; selling price remains in price.';
