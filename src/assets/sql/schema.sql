-- =====================================================================
--  BarFlow / Multi-tenant Bar & Restaurant Management — Database Schema
-- ---------------------------------------------------------------------
--  Single-file Postgres / Supabase migration.
--  Includes: enums, tables, indexes, RLS policies, helper functions,
--  triggers, and seed data for plans.
--
--  Apply with:   psql ... -f schema.sql
--                or paste into the Supabase SQL editor.
-- =====================================================================

-- ─────────────────────────────────────────────────────────────────────
--  Extensions
-- ─────────────────────────────────────────────────────────────────────
create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────────────────────────────────
--  Enums
-- ─────────────────────────────────────────────────────────────────────
do $$ begin
  create type public.app_role as enum ('admin','manager','bartender','waiter','cashier','super_admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.member_status as enum ('active','suspended','off');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invitation_status as enum ('pending','accepted','declined','revoked','expired');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.auth_provider as enum ('email','google');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.onboarding_status as enum ('pending_profile','workspace_required','completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.table_status as enum ('available','occupied','reserved','cleaning');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.table_shape as enum ('round','square');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.drink_category as enum
    ('Cocktails','Beer','Wine','Spirits','Mocktails','Soft Drinks','Snacks');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('new','preparing','served','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.service_request_type as enum ('waiter','bill','water');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_id as enum ('trial','basic','premium');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('cash','card','mobile','split');
exception when duplicate_object then null; end $$;

-- ─────────────────────────────────────────────────────────────────────
--  Tenants (each bar / restaurant)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.tenants (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text not null unique,
  country_code text not null default 'UG',
  logo         text,
  business_email text,
  phone        text,
  created_by   uuid references auth.users(id) on delete set null,
  setup_completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────
--  User profiles (mirror of auth.users)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             text not null,
  full_name         text,
  avatar_initials   text,
  phone             text,
  primary_tenant_id uuid references public.tenants(id) on delete set null,
  auth_provider     public.auth_provider not null default 'email',
  onboarding_status public.onboarding_status not null default 'workspace_required',
  email_verified_at timestamptz,
  last_sign_in_at   timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────
--  User roles  (NEVER stored on profiles — security best practice)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  tenant_id   uuid references public.tenants(id) on delete cascade,
  role        public.app_role not null,
  created_at  timestamptz not null default now(),
  unique (user_id, tenant_id, role)
);

-- Security-definer helper used in RLS — avoids recursive policy lookups.
create or replace function public.has_role(_user_id uuid, _tenant_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.user_roles
     where user_id = _user_id
       and role = _role
       and (
         (_role = 'super_admin' and tenant_id is null)
         or (_tenant_id is not null and tenant_id = _tenant_id)
       )
  )
$$;

create or replace function public.is_super_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = 'super_admin'
  )
$$;

-- ─────────────────────────────────────────────────────────────────────
--  Tenant members (staff roster)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  email       text not null,
  name        text not null,
  role        public.app_role not null default 'waiter',
  status      public.member_status not null default 'active',
  shift       text,
  phone       text,
  joined_at   timestamptz not null default now(),
  unique (tenant_id, email)
);
create unique index if not exists members_tenant_user_idx on public.members(tenant_id, user_id);

-- Create the is_member_of function after the members table exists
create or replace function public.is_member_of(_user_id uuid, _tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.members
     where user_id = _user_id
       and tenant_id = _tenant_id
       and status = 'active'
  )
$$;

create table if not exists public.tenant_invitations (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id) on delete cascade,
  email              text not null,
  invited_name       text not null,
  role               public.app_role not null default 'waiter',
  status             public.invitation_status not null default 'pending',
  invited_by_user_id uuid not null references auth.users(id) on delete cascade,
  phone              text,
  shift              text,
  token              uuid not null default gen_random_uuid(),
  invited_at         timestamptz not null default now(),
  accepted_at        timestamptz,
  expires_at         timestamptz not null default now() + interval '14 days'
);
create index if not exists tenant_invitations_tenant_idx on public.tenant_invitations(tenant_id);
create unique index if not exists tenant_invitations_pending_email_idx
  on public.tenant_invitations(tenant_id, lower(email))
  where status = 'pending';

create or replace function public.current_user_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.sync_member_role_to_user_roles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.user_roles
     where user_id = old.user_id
       and tenant_id = old.tenant_id;
    return old;
  end if;

  delete from public.user_roles
   where user_id = new.user_id
     and tenant_id = new.tenant_id;

  if new.status = 'active' then
    insert into public.user_roles (user_id, tenant_id, role)
    values (new.user_id, new.tenant_id, new.role)
    on conflict (user_id, tenant_id, role) do nothing;
  end if;

  return new;
end $$;

drop trigger if exists sync_member_roles on public.members;
create trigger sync_member_roles
after insert or update or delete on public.members
for each row execute function public.sync_member_role_to_user_roles();

create or replace function public.accept_tenant_invitation(_invitation_id uuid)
returns public.members
language plpgsql
security definer
set search_path = public
as $$
declare
  _invite public.tenant_invitations;
  _profile public.profiles;
  _member public.members;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select *
    into _invite
    from public.tenant_invitations
   where id = _invitation_id
     and status = 'pending'
     and lower(email) = public.current_user_email()
     and expires_at > now()
   for update;

  if _invite is null then
    raise exception 'invitation not found';
  end if;

  select *
    into _profile
    from public.profiles
   where id = auth.uid();

  insert into public.members (tenant_id, user_id, email, name, role, status, phone, shift, joined_at)
  values (
    _invite.tenant_id,
    auth.uid(),
    _profile.email,
    coalesce(_profile.full_name, _invite.invited_name, split_part(_profile.email, '@', 1)),
    _invite.role,
    'active',
    coalesce(_invite.phone, _profile.phone),
    _invite.shift,
    now()
  )
  on conflict (tenant_id, email) do update
    set user_id = excluded.user_id,
        name = excluded.name,
        role = excluded.role,
        status = excluded.status,
        phone = excluded.phone,
        shift = excluded.shift,
        joined_at = excluded.joined_at
  returning * into _member;

  update public.tenant_invitations
     set status = 'accepted',
         accepted_at = now()
   where id = _invite.id;

  update public.profiles
     set primary_tenant_id = coalesce(primary_tenant_id, _invite.tenant_id),
         onboarding_status = 'completed',
         updated_at = now()
   where id = auth.uid();

  return _member;
end $$;

-- ─────────────────────────────────────────────────────────────────────
--  Subscription plans (one row per plan_id) + tenant subscriptions
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.plans (
  id            public.plan_id primary key,
  name          text not null,
  price_ugx     integer not null,
  tagline       text,
  max_tables    integer,
  max_staff     integer,
  max_zones     integer,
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

-- ─────────────────────────────────────────────────────────────────────
--  Venue profile (per-tenant settings — receipt/print/loyalty/etc.)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.venue_profiles (
  tenant_id              uuid primary key references public.tenants(id) on delete cascade,
  name                   text not null,
  tagline                text,
  address                text,
  phone                  text,
  tax_id                 text,
  tax_rate               numeric(5,2) default 18,
  service_charge         numeric(5,2) default 10,
  suggested_tips         integer[] default '{10,15,20}',
  footer                 text,
  alcohol_notice         boolean default true,
  water_price            numeric(12,2) default 0,
  waiter_fee             numeric(12,2) default 0,
  water_label            text default 'Bottled water (500ml)',
  cover_charge           numeric(12,2) default 0,
  min_spend_per_guest    numeric(12,2) default 0,
  happy_hour             jsonb,    -- HappyHourRule
  membership_tiers       jsonb default '[]'::jsonb,
  custom_zones           text[]    default '{}',
  avg_prep_time_minutes  integer default 5,
  loyalty                jsonb,    -- LoyaltyConfig (see below)
  shift_report_enabled   boolean default false,
  shift_report_at        text,
  updated_at             timestamptz not null default now()
);
-- Documentation for the loyalty JSON shape:
--   {
--     enabled: boolean,
--     programName: text,
--     baseCurrencyPerPoint: int,
--     earnRules: [{
--        id, name, category?, drinkIds?, currencyPerPoint,
--        multiplier?, startHour?, endHour?, enabled
--     }],
--     redeemValuePerPoint: int,
--     minRedeemPoints: int,
--     rewardTiers: [{ id, pointsRequired, reward, valueCurrency? }],
--     signupBonus, birthdayBonus, expiryDays
--   }

-- ─────────────────────────────────────────────────────────────────────
--  Tables (floor plan)
-- ─────────────────────────────────────────────────────────────────────
create or replace function public.create_tenant_with_admin(
  _name text,
  _country_code text default 'UG',
  _logo text default null,
  _business_email text default null,
  _phone text default null
) returns public.tenants
language plpgsql
security definer
set search_path = public
as $$
declare
  _tenant public.tenants;
  _profile public.profiles;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select *
    into _profile
    from public.profiles
   where id = auth.uid();

  if _profile is null then
    raise exception 'profile not found';
  end if;

  insert into public.tenants (name, slug, country_code, logo, business_email, phone, created_by, setup_completed_at)
  values (
    _name,
    regexp_replace(lower(trim(_name)), '[^a-z0-9]+', '-', 'g'),
    coalesce(_country_code, 'UG'),
    _logo,
    coalesce(_business_email, _profile.email),
    _phone,
    auth.uid(),
    now()
  )
  returning * into _tenant;

  insert into public.members (tenant_id, user_id, email, name, role, status, phone, joined_at)
  values (
    _tenant.id,
    auth.uid(),
    _profile.email,
    coalesce(_profile.full_name, split_part(_profile.email, '@', 1)),
    'admin',
    'active',
    coalesce(_phone, _profile.phone),
    now()
  )
  on conflict (tenant_id, email) do update
    set user_id = excluded.user_id,
        name = excluded.name,
        role = excluded.role,
        status = excluded.status,
        phone = excluded.phone,
        joined_at = excluded.joined_at;

  insert into public.subscriptions (tenant_id)
  values (_tenant.id)
  on conflict (tenant_id) do nothing;

  insert into public.venue_profiles (tenant_id, name, phone)
  values (_tenant.id, _tenant.name, _phone)
  on conflict (tenant_id) do nothing;

  -- Create main branch for the new tenant
  insert into public.branches (tenant_id, name, is_main_branch, is_active)
  values (_tenant.id, _tenant.name || ' - Main Location', true, true)
  on conflict do nothing;

  update public.profiles
     set primary_tenant_id = coalesce(primary_tenant_id, _tenant.id),
         onboarding_status = 'completed',
         updated_at = now()
   where id = auth.uid();

  return _tenant;
end $$;

create table if not exists public.bar_tables (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  number        integer not null,
  label         text,
  seats         integer not null default 4,
  status        public.table_status not null default 'available',
  zone          text not null default 'Main',
  x             numeric(6,2) not null default 50,
  y             numeric(6,2) not null default 50,
  width         numeric(6,2),
  height        numeric(6,2),
  rotation      integer default 0,
  shape         public.table_shape not null default 'round',
  active_tab_id uuid,
  created_at    timestamptz not null default now(),
  unique (tenant_id, number)
);
create index if not exists bar_tables_tenant_idx on public.bar_tables(tenant_id);

-- ─────────────────────────────────────────────────────────────────────
--  Drinks / menu items
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.drinks (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  name         text not null,
  category     public.drink_category not null,
  price        numeric(12,2) not null,
  description  text,
  image        text,
  abv          numeric(4,2),
  available    boolean not null default true,
  popular      boolean not null default false,
  prep_time    integer,
  photo_url    text,
  ingredients  text,
  allergens    text[] default '{}',
  created_at   timestamptz not null default now()
);
create index if not exists drinks_tenant_idx on public.drinks(tenant_id);

-- ─────────────────────────────────────────────────────────────────────
--  Tabs (a customer session at a table)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.tabs (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id) on delete cascade,
  table_id         uuid not null references public.bar_tables(id) on delete cascade,
  table_number     integer not null,
  letter           text,
  customer_name    text,
  party_size       integer,
  guest_ids        text[] default '{}',
  opened_at        timestamptz not null default now(),
  closed_at        timestamptz,
  last_activity_at timestamptz default now()
);
create index if not exists tabs_tenant_open_idx on public.tabs(tenant_id) where closed_at is null;

-- ─────────────────────────────────────────────────────────────────────
--  Orders + items (items stored as JSONB for fast write of cart batches)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  tab_id         uuid not null references public.tabs(id) on delete cascade,
  table_id       uuid not null references public.bar_tables(id) on delete cascade,
  table_number   integer not null,
  status         public.order_status not null default 'new',
  items          jsonb not null default '[]'::jsonb, -- [{drinkId,name,price,quantity,notes}]
  total          numeric(12,2) not null default 0,
  customer_name  text,
  served_by      uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_tenant_status_idx on public.orders(tenant_id, status);
create index if not exists orders_tab_idx           on public.orders(tab_id);

-- ─────────────────────────────────────────────────────────────────────
--  Service requests (call waiter / bill / water etc.)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.service_requests (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  tab_id          uuid not null references public.tabs(id) on delete cascade,
  table_id        uuid not null references public.bar_tables(id) on delete cascade,
  table_number    integer not null,
  type            public.service_request_type not null,
  note            text,
  charged_amount  numeric(12,2),
  split           jsonb,
  acknowledged_at timestamptz,
  resolved        boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists service_requests_tenant_open_idx
  on public.service_requests(tenant_id) where resolved = false;

-- ─────────────────────────────────────────────────────────────────────
--  Payments (one or more rows per closed tab, supports split payments)
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  tab_id      uuid not null references public.tabs(id) on delete cascade,
  method      public.payment_method not null,
  amount      numeric(12,2) not null,
  tendered    numeric(12,2),
  change_due  numeric(12,2),
  reference   text,
  created_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────────────
--  Loyalty: customers, points ledger, redemptions
-- ─────────────────────────────────────────────────────────────────────
create table if not exists public.loyalty_customers (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  guest_id        text,                -- device-persistent anon id
  user_id         uuid references auth.users(id) on delete set null,
  name            text,
  phone           text,
  email           text,
  birthday        date,
  points_balance  integer not null default 0,
  total_spent     numeric(14,2) not null default 0,
  visits          integer not null default 0,
  signup_bonus_awarded boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, guest_id),
  unique (tenant_id, phone)
);
create index if not exists loyalty_customers_tenant_idx on public.loyalty_customers(tenant_id);

create table if not exists public.loyalty_ledger (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  customer_id     uuid not null references public.loyalty_customers(id) on delete cascade,
  tab_id          uuid references public.tabs(id) on delete set null,
  -- Positive = earned, negative = redeemed/expired/adjusted
  points_delta    integer not null,
  reason          text not null, -- 'earn','redeem','expire','signup','birthday','adjust'
  rule_id         text,          -- LoyaltyEarnRule.id that fired (when reason='earn')
  reward_id       text,          -- LoyaltyRewardTier.id (when reason='redeem')
  amount_currency numeric(12,2), -- spend that produced earn, or redeem cash value
  expires_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists loyalty_ledger_customer_idx on public.loyalty_ledger(customer_id);
create index if not exists loyalty_ledger_tenant_idx   on public.loyalty_ledger(tenant_id);

-- Server-side helper: award points using the venue's loyalty config.
-- Call this from an order-paid trigger or edge function.
create or replace function public.loyalty_award_points(
  _tenant_id    uuid,
  _customer_id  uuid,
  _tab_id       uuid,
  _amount       numeric,
  _category     text default null,
  _drink_id     text default null
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg          jsonb;
  rule         jsonb;
  matched_rule jsonb;
  per          integer;
  mult         numeric := 1;
  hr           integer := extract(hour from now())::int;
  pts          integer := 0;
  expires      timestamptz;
  rule_id_txt  text;
begin
  select loyalty into cfg from public.venue_profiles where tenant_id = _tenant_id;
  if cfg is null or coalesce((cfg->>'enabled')::boolean, false) = false then
    return 0;
  end if;

  -- Find first matching enabled rule (mirrors src/lib/loyalty.ts pickEarnRule)
  for rule in
    select value from jsonb_array_elements(coalesce(cfg->'earnRules', '[]'::jsonb))
  loop
    if coalesce((rule->>'enabled')::boolean, true) = false then
      continue;
    end if;
    if (rule->>'category') is not null
       and (rule->>'category') <> 'All'
       and _category is not null
       and (rule->>'category') <> _category then
      continue;
    end if;
    if jsonb_typeof(rule->'drinkIds') = 'array'
       and jsonb_array_length(rule->'drinkIds') > 0
       and _drink_id is not null
       and not (rule->'drinkIds' ? _drink_id) then
      continue;
    end if;
    if (rule->>'startHour') is not null and (rule->>'endHour') is not null then
      if not (hr >= (rule->>'startHour')::int and hr < (rule->>'endHour')::int) then
        continue;
      end if;
    end if;
    matched_rule := rule;
    exit;
  end loop;

  if matched_rule is not null then
    per  := coalesce((matched_rule->>'currencyPerPoint')::int,
                     (cfg->>'baseCurrencyPerPoint')::int, 1000);
    mult := coalesce((matched_rule->>'multiplier')::numeric, 1);
    rule_id_txt := matched_rule->>'id';
  else
    per  := coalesce((cfg->>'baseCurrencyPerPoint')::int, 1000);
    mult := 1;
    rule_id_txt := 'base';
  end if;

  if per is null or per <= 0 then
    return 0;
  end if;

  pts := floor((_amount / per::numeric) * mult)::int;
  if pts <= 0 then
    return 0;
  end if;

  if (cfg->>'expiryDays') is not null and (cfg->>'expiryDays')::int > 0 then
    expires := now() + ((cfg->>'expiryDays')::int || ' days')::interval;
  end if;

  insert into public.loyalty_ledger
    (tenant_id, customer_id, tab_id, points_delta, reason,
     rule_id, amount_currency, expires_at)
  values
    (_tenant_id, _customer_id, _tab_id, pts, 'earn',
     rule_id_txt, _amount, expires);

  update public.loyalty_customers
     set points_balance = points_balance + pts,
         total_spent    = total_spent + _amount,
         updated_at     = now()
   where id = _customer_id;

  return pts;
end $$;

-- Redemption helper — debits the customer's balance and writes a ledger row.
create or replace function public.loyalty_redeem_points(
  _tenant_id   uuid,
  _customer_id uuid,
  _tab_id      uuid,
  _points      integer,
  _reward_id   text default null
) returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg          jsonb;
  bal          integer;
  min_redeem   integer;
  per_value    numeric;
  cash_value   numeric;
begin
  if _points is null or _points <= 0 then
    raise exception 'points must be > 0';
  end if;

  select loyalty into cfg from public.venue_profiles where tenant_id = _tenant_id;
  if cfg is null or coalesce((cfg->>'enabled')::boolean, false) = false then
    raise exception 'loyalty disabled';
  end if;

  min_redeem := coalesce((cfg->>'minRedeemPoints')::int, 0);
  per_value  := coalesce((cfg->>'redeemValuePerPoint')::numeric, 0);

  select points_balance into bal
    from public.loyalty_customers
   where id = _customer_id and tenant_id = _tenant_id
   for update;

  if bal is null then
    raise exception 'customer not found';
  end if;
  if _points < min_redeem then
    raise exception 'below minimum redemption (% pts)', min_redeem;
  end if;
  if bal < _points then
    raise exception 'insufficient points balance';
  end if;

  cash_value := _points * per_value;

  insert into public.loyalty_ledger
    (tenant_id, customer_id, tab_id, points_delta, reason, reward_id, amount_currency)
  values
    (_tenant_id, _customer_id, _tab_id, -_points, 'redeem', _reward_id, cash_value);

  update public.loyalty_customers
     set points_balance = points_balance - _points,
         updated_at     = now()
   where id = _customer_id;

  return cash_value;
end $$;


-- ─────────────────────────────────────────────────────────────────────
--  Branches (multiple locations per tenant)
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

-- Add branch_id to existing tables
alter table public.bar_tables 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

alter table public.drinks 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

alter table public.tabs 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

alter table public.orders 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

alter table public.service_requests 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

alter table public.payments 
add column if not exists branch_id uuid references public.branches(id) on delete cascade;

-- Add branch limits to plans
alter table public.plans 
add column if not exists max_branches integer;

-- Helper functions for branches
create or replace function public.get_branch_count(_tenant_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.branches
  where tenant_id = _tenant_id and is_active = true
$$;

create or replace function public.can_add_branch(_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select 
    case 
      when p.max_branches is null then true -- unlimited (premium)
      else public.get_branch_count(_tenant_id) < p.max_branches
    end
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.tenant_id = _tenant_id
$$;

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
as $$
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
end $$;

-- ─────────────────────────────────────────────────────────────────────
--  Updated-at trigger helper
-- ─────────────────────────────────────────────────────────────────────
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  for t in select unnest(array[
      'tenants','profiles','venue_profiles','subscriptions','orders',
      'loyalty_customers','branches'
  ])
  loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I;
       create trigger set_updated_at before update on public.%I
       for each row execute function public.tg_set_updated_at();', t, t);
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────
--  Auth: auto-create profile on signup
-- ─────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_initials,
    auth_provider,
    onboarding_status,
    email_verified_at,
    last_sign_in_at
  )
  values (
    new.id,
    lower(new.email),
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name', 
      split_part(new.email,'@',1)
    ),
    upper(left(coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      new.email
    ), 2)),
    case 
      when new.raw_app_meta_data->>'provider' = 'google' then 'google'::public.auth_provider
      else 'email'::public.auth_provider
    end,
    'workspace_required',
    coalesce(
      new.email_confirmed_at, 
      case when new.raw_app_meta_data->>'provider' = 'google' then now() end
    ),
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        auth_provider = excluded.auth_provider,
        email_verified_at = coalesce(public.profiles.email_verified_at, excluded.email_verified_at),
        last_sign_in_at = now();
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Also handle updates to auth.users (for sign-ins and profile updates)
drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
after update on auth.users
for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────────────
--  Row-Level Security
-- ─────────────────────────────────────────────────────────────────────
alter table public.tenants            enable row level security;
alter table public.profiles           enable row level security;
alter table public.user_roles         enable row level security;
alter table public.members            enable row level security;
alter table public.tenant_invitations enable row level security;
alter table public.subscriptions      enable row level security;
alter table public.venue_profiles     enable row level security;
alter table public.bar_tables         enable row level security;
alter table public.drinks             enable row level security;
alter table public.tabs               enable row level security;
alter table public.orders             enable row level security;
alter table public.service_requests   enable row level security;
alter table public.payments           enable row level security;
alter table public.loyalty_customers  enable row level security;
alter table public.loyalty_ledger     enable row level security;
alter table public.plans              enable row level security;
alter table public.branches           enable row level security;

-- Profiles: each user reads/writes their own row.
drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- user_roles: a user can read their own roles; super admins manage all.
drop policy if exists "user_roles self read" on public.user_roles;
create policy "user_roles self read" on public.user_roles
  for select using (auth.uid() = user_id or public.is_super_admin(auth.uid()));

drop policy if exists "user_roles super manage" on public.user_roles;
create policy "user_roles super manage" on public.user_roles
  for all using (public.is_super_admin(auth.uid()))
            with check (public.is_super_admin(auth.uid()));

-- Plans: readable by everyone (anon menu pricing).
drop policy if exists "plans public read" on public.plans;
create policy "plans public read" on public.plans for select using (true);

-- Generic helper: tenant-scoped policies.
-- A small macro we inline below for each per-tenant table.

-- TENANTS: members can read; admins/managers update; creation goes through the helper function.
drop policy if exists "tenants member read" on public.tenants;
create policy "tenants member read" on public.tenants
  for select using (
    public.is_member_of(auth.uid(), id)
    or public.is_super_admin(auth.uid())
    or exists (
      select 1
        from public.tenant_invitations
       where tenant_id = id
         and lower(email) = public.current_user_email()
         and status = 'pending'
    )
  );

drop policy if exists "tenants owner manage" on public.tenants;
drop policy if exists "tenants admin manage" on public.tenants;
create policy "tenants admin manage" on public.tenants
  for update using (
    public.has_role(auth.uid(), id, 'admin')
    or public.has_role(auth.uid(), id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), id, 'admin')
    or public.has_role(auth.uid(), id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Tenant-scoped tables — same shape repeated.
drop policy if exists "members tenant read" on public.members;
drop policy if exists "members admin manage" on public.members;
create policy "members tenant read" on public.members
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );
create policy "members admin manage" on public.members
  for all using (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

drop policy if exists "tenant invitations read" on public.tenant_invitations;
drop policy if exists "tenant invitations manage" on public.tenant_invitations;
create policy "tenant invitations read" on public.tenant_invitations
  for select using (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
    or lower(email) = public.current_user_email()
  );
create policy "tenant invitations manage" on public.tenant_invitations
  for all using (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'admin')
    or public.has_role(auth.uid(), tenant_id, 'manager')
    or public.is_super_admin(auth.uid())
  );

-- Branches: members can view, admins/managers can manage
drop policy if exists "branches tenant read" on public.branches;
drop policy if exists "branches admin manage" on public.branches;
create policy "branches tenant read" on public.branches
  for select using (
    public.is_member_of(auth.uid(), tenant_id) or 
    public.is_super_admin(auth.uid())
  );
create policy "branches admin manage" on public.branches
  for all using (
    public.has_role(auth.uid(), tenant_id, 'admin') or
    public.has_role(auth.uid(), tenant_id, 'manager') or
    public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'admin') or
    public.has_role(auth.uid(), tenant_id, 'manager') or
    public.is_super_admin(auth.uid())
  );

-- Tenant-scoped settings managed by admins/managers.
do $$
declare t text;
begin
  for t in select unnest(array[
      'subscriptions','venue_profiles','bar_tables','drinks'
  ])
  loop
    execute format($p$
      drop policy if exists "%1$s tenant read"  on public.%1$I;
      drop policy if exists "%1$s manager write" on public.%1$I;
      create policy "%1$s tenant read" on public.%1$I
        for select using (public.is_member_of(auth.uid(), tenant_id)
                          or public.is_super_admin(auth.uid()));
      create policy "%1$s manager write" on public.%1$I
        for all using (
          public.has_role(auth.uid(), tenant_id, 'admin')
          or public.has_role(auth.uid(), tenant_id, 'manager')
          or public.is_super_admin(auth.uid())
        )
        with check (
          public.has_role(auth.uid(), tenant_id, 'admin')
          or public.has_role(auth.uid(), tenant_id, 'manager')
          or public.is_super_admin(auth.uid())
        );
    $p$, t);
  end loop;
end $$;

-- Operational tenant data writable by active staff.
do $$
declare t text;
begin
  for t in select unnest(array[
      'tabs','orders','service_requests','payments',
      'loyalty_customers','loyalty_ledger'
  ])
  loop
    execute format($p$
      drop policy if exists "%1$s tenant read"  on public.%1$I;
      drop policy if exists "%1$s tenant write" on public.%1$I;
      create policy "%1$s tenant read" on public.%1$I
        for select using (public.is_member_of(auth.uid(), tenant_id)
                          or public.is_super_admin(auth.uid()));
      create policy "%1$s tenant write" on public.%1$I
        for all using (
          public.is_member_of(auth.uid(), tenant_id)
          or public.is_super_admin(auth.uid())
        )
        with check (
          public.is_member_of(auth.uid(), tenant_id)
          or public.is_super_admin(auth.uid())
        );
    $p$, t);
  end loop;
end $$;

-- Customer-facing (anonymous) order placement is handled via SECURITY DEFINER
-- RPC functions (recommended) rather than open RLS — keep RLS strict.

-- ─────────────────────────────────────────────────────────────────────
--  Seed: subscription plans
-- ─────────────────────────────────────────────────────────────────────
insert into public.plans (id, name, price_ugx, tagline, max_tables, max_staff, max_zones, max_branches, features) values
  ('trial',   'Free Trial', 0,
     '7 days, full Premium access', 50, 20, 10, 1,
     '[{"label":"All Premium features unlocked","included":true},
       {"label":"QR ordering + live kitchen board","included":true},
       {"label":"Unlimited customer scans","included":true},
       {"label":"Auto-converts to Basic after 7 days","included":true}]'::jsonb),
  ('basic',   'Basic',      50000,
     'For single-venue bars', 15, 6, 3, 2,
     '[{"label":"Up to 15 tables, 3 zones","included":true},
       {"label":"QR ordering + live orders board","included":true},
       {"label":"Thermal receipt & kitchen printing","included":true},
       {"label":"Daily sales report","included":true}]'::jsonb),
  ('premium', 'Premium',    85000,
     'For busy clubs & multi-zone venues', null, null, null, null,
     '[{"label":"Unlimited tables, zones & staff","included":true},
       {"label":"Happy Hour & dynamic pricing","included":true},
       {"label":"Loyalty / membership tiers","included":true},
       {"label":"Cover charge & minimum spend rules","included":true},
       {"label":"Split-bill printing","included":true},
       {"label":"Shift X-report grouped by zone","included":true}]'::jsonb)
on conflict (id) do update set
  name=excluded.name, price_ugx=excluded.price_ugx, tagline=excluded.tagline,
  max_tables=excluded.max_tables, max_staff=excluded.max_staff,
  max_zones=excluded.max_zones, max_branches=excluded.max_branches, features=excluded.features;

-- ─────────────────────────────────────────────────────────────────────
--  Useful views
-- ─────────────────────────────────────────────────────────────────────
create or replace view public.v_tenant_revenue_today as
  select o.tenant_id,
         count(*)            as orders_count,
         sum(o.total)        as revenue,
         count(distinct o.tab_id) as covers
    from public.orders o
   where o.created_at::date = current_date
     and o.status <> 'cancelled'
   group by o.tenant_id;

create or replace view public.v_tenant_zone_revenue_today as
  select o.tenant_id, t.zone,
         count(*) as orders_count,
         sum(o.total) as revenue
    from public.orders o
    join public.bar_tables t on t.id = o.table_id
   where o.created_at::date = current_date
     and o.status <> 'cancelled'
   group by o.tenant_id, t.zone;

-- =====================================================================
--  END OF SCHEMA
-- =====================================================================
