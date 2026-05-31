-- Subscriptions: canonical DB source + super-admin ops + Stripe webhook helpers
-- Apply: supabase db push  (or run in SQL editor)

-- Plan enum + catalog
do $$ begin
  create type public.plan_id as enum ('trial', 'basic', 'premium');
exception when duplicate_object then null;
end $$;

create table if not exists public.plans (
  id            public.plan_id primary key,
  name          text not null,
  price_ugx     integer not null,
  tagline       text,
  max_tables    integer,
  max_staff     integer,
  max_zones     integer,
  max_branches  integer default 1,
  features      jsonb not null default '[]'::jsonb
);

create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  tenant_id                uuid not null unique references public.tenants(id) on delete cascade,
  plan_id                  public.plan_id not null default 'trial',
  started_at               timestamptz not null default now(),
  renews_at                timestamptz not null default now() + interval '7 days',
  cancel_at_period_end     boolean not null default false,
  payment_method_kind      text,
  payment_method_tail      text,
  stripe_customer_id       text,
  stripe_subscription_id   text,
  updated_at               timestamptz not null default now()
);

alter table public.plans add column if not exists max_branches integer default 1;

insert into public.plans (id, name, price_ugx, tagline, max_tables, max_staff, max_zones, max_branches, features) values
  ('trial', 'Free Trial', 0, '7 days, full Premium access', 50, 20, 10, 1, '[]'::jsonb),
  ('basic', 'Basic', 50000, 'For single-venue bars', 15, 6, 3, 2, '[]'::jsonb),
  ('premium', 'Premium', 85000, 'For busy clubs & multi-location', null, null, null, null, '[]'::jsonb)
on conflict (id) do update set
  name = excluded.name,
  price_ugx = excluded.price_ugx,
  tagline = excluded.tagline,
  max_tables = excluded.max_tables,
  max_staff = excluded.max_staff,
  max_zones = excluded.max_zones,
  max_branches = excluded.max_branches;

-- Backfill subscription rows for tenants missing one
insert into public.subscriptions (tenant_id, plan_id, started_at, renews_at)
select t.id, 'trial', now(), now() + interval '7 days'
  from public.tenants t
 where not exists (select 1 from public.subscriptions s where s.tenant_id = t.id)
on conflict (tenant_id) do nothing;

alter table public.subscriptions enable row level security;
alter table public.plans enable row level security;

drop policy if exists "plans public read" on public.plans;
create policy "plans public read" on public.plans for select using (true);

drop policy if exists "subscriptions tenant read" on public.subscriptions;
create policy "subscriptions tenant read" on public.subscriptions
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

-- Admins may update billing flags; plan changes go through RPC / Stripe webhook
drop policy if exists "subscriptions admin write" on public.subscriptions;
create policy "subscriptions admin write" on public.subscriptions
  for update using (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.is_super_admin(auth.uid())
  );

-- Map DB row → app Subscription JSON shape
create or replace function public.subscription_row_to_json(_row public.subscriptions)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'planId', _row.plan_id::text,
    'startedAt', _row.started_at,
    'renewsAt', _row.renews_at,
    'cancelAtPeriodEnd', _row.cancel_at_period_end,
    'paymentMethodTail', _row.payment_method_tail,
    'paymentMethodKind', _row.payment_method_kind
  );
$$;

create or replace function public.get_tenant_subscription(_tenant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _row public.subscriptions;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  if not (
    public.is_member_of(auth.uid(), _tenant_id)
    or public.is_super_admin(auth.uid())
  ) then
    raise exception 'not authorized';
  end if;

  select * into _row from public.subscriptions where tenant_id = _tenant_id;

  if not found then
    insert into public.subscriptions (tenant_id)
    values (_tenant_id)
    returning * into _row;
  end if;

  return public.subscription_row_to_json(_row);
end;
$$;

-- Super admin: list all tenant subscriptions
create or replace function public.list_all_tenant_subscriptions()
returns table (
  tenant_id uuid,
  subscription jsonb
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin(auth.uid()) then
    raise exception 'super admin required';
  end if;

  return query
  select s.tenant_id, public.subscription_row_to_json(s)
    from public.subscriptions s
    order by s.updated_at desc;
end;
$$;

-- Super admin: change plan (restarts period from now)
create or replace function public.admin_set_tenant_subscription_plan(
  _tenant_id uuid,
  _plan_id public.plan_id
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _row public.subscriptions;
  _period interval;
begin
  if not public.is_super_admin(auth.uid()) then
    raise exception 'super admin required';
  end if;

  _period := case when _plan_id = 'trial' then interval '7 days' else interval '30 days' end;

  insert into public.subscriptions (tenant_id, plan_id, started_at, renews_at, cancel_at_period_end)
  values (_tenant_id, _plan_id, now(), now() + _period, false)
  on conflict (tenant_id) do update set
    plan_id = excluded.plan_id,
    started_at = now(),
    renews_at = now() + _period,
    cancel_at_period_end = false,
    updated_at = now()
  returning * into _row;

  return public.subscription_row_to_json(_row);
end;
$$;

-- Super admin: stack one billing period (renew without changing plan)
create or replace function public.admin_stack_tenant_subscription(_tenant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _row public.subscriptions;
  _period interval;
  _anchor timestamptz;
begin
  if not public.is_super_admin(auth.uid()) then
    raise exception 'super admin required';
  end if;

  select * into _row from public.subscriptions where tenant_id = _tenant_id;
  if not found then
    insert into public.subscriptions (tenant_id)
    values (_tenant_id)
    returning * into _row;
  end if;

  _period := case when _row.plan_id = 'trial' then interval '7 days' else interval '30 days' end;
  _anchor := greatest(now(), _row.renews_at);

  update public.subscriptions
     set renews_at = _anchor + _period,
         cancel_at_period_end = false,
         updated_at = now()
   where tenant_id = _tenant_id
  returning * into _row;

  return public.subscription_row_to_json(_row);
end;
$$;

-- Tenant admin: cancel / resume at period end
create or replace function public.set_subscription_cancel_at_period_end(
  _tenant_id uuid,
  _cancel boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _row public.subscriptions;
begin
  if not public.has_role(auth.uid(), _tenant_id, 'admin') and not public.is_super_admin(auth.uid()) then
    raise exception 'admin required';
  end if;

  update public.subscriptions
     set cancel_at_period_end = _cancel,
         updated_at = now()
   where tenant_id = _tenant_id
  returning * into _row;

  if not found then
    raise exception 'subscription not found';
  end if;

  return public.subscription_row_to_json(_row);
end;
$$;

-- Called by Stripe webhook (service role) after successful card checkout
create or replace function public.apply_stripe_subscription_checkout(
  _tenant_id uuid,
  _plan_id public.plan_id,
  _stripe_customer_id text default null,
  _stripe_subscription_id text default null,
  _payment_method_tail text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _row public.subscriptions;
begin
  if _plan_id = 'trial' then
    raise exception 'cannot purchase trial via stripe';
  end if;

  insert into public.subscriptions (
    tenant_id, plan_id, started_at, renews_at, cancel_at_period_end,
    payment_method_kind, payment_method_tail,
    stripe_customer_id, stripe_subscription_id
  )
  values (
    _tenant_id, _plan_id, now(), now() + interval '30 days', false,
    'card', coalesce(_payment_method_tail, 'card'),
    _stripe_customer_id, _stripe_subscription_id
  )
  on conflict (tenant_id) do update set
    plan_id = excluded.plan_id,
    started_at = now(),
    renews_at = now() + interval '30 days',
    cancel_at_period_end = false,
    payment_method_kind = 'card',
    payment_method_tail = coalesce(excluded.payment_method_tail, subscriptions.payment_method_tail),
    stripe_customer_id = coalesce(excluded.stripe_customer_id, subscriptions.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, subscriptions.stripe_subscription_id),
    updated_at = now()
  returning * into _row;

  return public.subscription_row_to_json(_row);
end;
$$;

grant execute on function public.get_tenant_subscription(uuid) to authenticated;
grant execute on function public.list_all_tenant_subscriptions() to authenticated;
grant execute on function public.admin_set_tenant_subscription_plan(uuid, public.plan_id) to authenticated;
grant execute on function public.admin_stack_tenant_subscription(uuid) to authenticated;
grant execute on function public.set_subscription_cancel_at_period_end(uuid, boolean) to authenticated;
grant execute on function public.apply_stripe_subscription_checkout(uuid, public.plan_id, text, text, text) to service_role;
