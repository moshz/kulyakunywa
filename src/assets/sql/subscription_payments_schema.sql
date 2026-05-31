-- =====================================================================
--  Subscription Payments Schema
-- ---------------------------------------------------------------------
--  Database schema for handling subscription payments via MTN Mobile Money
-- =====================================================================

-- Payment status enum
do $$ begin
  create type public.payment_status as enum ('PENDING','SUCCESSFUL','FAILED','TIMEOUT','CANCELLED');
exception when duplicate_object then null; end $$;

-- Subscription payments table
create table if not exists public.subscription_payments (
  id                        uuid primary key default gen_random_uuid(),
  tenant_id                 uuid not null references public.tenants(id) on delete cascade,
  plan_id                   public.plan_id not null,
  payment_amount            numeric(12,2) not null,
  payment_method            text not null, -- 'mobile_money', 'card'
  payment_status            public.payment_status not null default 'PENDING',
  
  -- MTN Mobile Money fields
  reference_number          text unique, -- MTN reference ID
  external_id               text,
  phone_number              text,
  payer_message             text,
  payee_note                text,
  financial_transaction_id  text,
  failure_reason            text,
  
  -- Invoice details
  invoice_number            text not null,
  
  -- Timestamps
  payment_date              date not null default current_date,
  payment_time              time not null default current_time,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- Indexes
create index if not exists subscription_payments_tenant_idx on public.subscription_payments(tenant_id);
create index if not exists subscription_payments_status_idx on public.subscription_payments(payment_status);
create index if not exists subscription_payments_reference_idx on public.subscription_payments(reference_number);
create index if not exists subscription_payments_date_idx on public.subscription_payments(payment_date);

-- MTN Mobile Money configuration table (encrypted credentials)
create table if not exists public.mtn_momo_config (
  id                        uuid primary key default gen_random_uuid(),
  user_id                   uuid not null references auth.users(id) on delete cascade,
  subscription_key_encrypted text not null,
  api_user_id_encrypted     text not null,
  api_key_encrypted         text not null,
  target_environment        text not null default 'sandbox',
  base_url                  text not null default 'https://sandbox.momodeveloper.mtn.com',
  is_active                 boolean not null default true,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  
  unique(user_id, is_active) -- Only one active config per user
);

-- RLS Policies
alter table public.subscription_payments enable row level security;
alter table public.mtn_momo_config enable row level security;

-- Subscription payments policies
drop policy if exists "subscription_payments_tenant_access" on public.subscription_payments;
create policy "subscription_payments_tenant_access" on public.subscription_payments
  for all using (
    public.is_member_of(auth.uid(), tenant_id) or 
    public.is_super_admin(auth.uid())
  )
  with check (
    public.has_role(auth.uid(), tenant_id, 'admin') or
    public.has_role(auth.uid(), tenant_id, 'manager') or
    public.is_super_admin(auth.uid())
  );

-- MTN config policies (users can only access their own config)
drop policy if exists "mtn_config_user_access" on public.mtn_momo_config;
create policy "mtn_config_user_access" on public.mtn_momo_config
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Function to process successful subscription payment
create or replace function public.process_subscription_payment(
  _payment_id uuid,
  _financial_transaction_id text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _payment public.subscription_payments;
  _new_renews_at timestamptz;
begin
  -- Get payment details
  select * into _payment
  from public.subscription_payments
  where id = _payment_id and payment_status = 'SUCCESSFUL';
  
  if _payment is null then
    raise exception 'Payment not found or not successful';
  end if;
  
  -- Calculate new renewal date (30 days from now or current renewal date)
  select 
    case 
      when s.renews_at > now() then s.renews_at + interval '30 days'
      else now() + interval '30 days'
    end
  into _new_renews_at
  from public.subscriptions s
  where s.tenant_id = _payment.tenant_id;
  
  -- Update subscription
  update public.subscriptions
  set 
    plan_id = _payment.plan_id,
    renews_at = _new_renews_at,
    cancel_at_period_end = false,
    payment_method_kind = _payment.payment_method,
    payment_method_tail = right(_payment.phone_number, 4),
    updated_at = now()
  where tenant_id = _payment.tenant_id;
  
  -- Update payment record with financial transaction ID
  if _financial_transaction_id is not null then
    update public.subscription_payments
    set 
      financial_transaction_id = _financial_transaction_id,
      updated_at = now()
    where id = _payment_id;
  end if;
end $$;

-- Function to handle failed payments
create or replace function public.handle_failed_payment(
  _payment_id uuid,
  _failure_reason text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Update payment record
  update public.subscription_payments
  set 
    payment_status = 'FAILED',
    failure_reason = _failure_reason,
    updated_at = now()
  where id = _payment_id;
  
  -- Could add logic here to:
  -- - Send notification to tenant
  -- - Log the failure
  -- - Trigger retry logic
end $$;

-- Updated at trigger
drop trigger if exists set_updated_at_subscription_payments on public.subscription_payments;
create trigger set_updated_at_subscription_payments 
  before update on public.subscription_payments
  for each row execute function public.tg_set_updated_at();

drop trigger if exists set_updated_at_mtn_config on public.mtn_momo_config;
create trigger set_updated_at_mtn_config 
  before update on public.mtn_momo_config
  for each row execute function public.tg_set_updated_at();