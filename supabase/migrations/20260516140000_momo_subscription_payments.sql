-- Mobile money config + subscription payment records for MTN / Airtel billing

create table if not exists public.mtn_momo_config (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_key_encrypted text not null,
  api_user_id_encrypted text not null,
  api_key_encrypted text not null,
  target_environment text not null default 'sandbox',
  base_url text not null default 'https://sandbox.momodeveloper.mtn.com',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.airtel_money_config (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id_encrypted text not null,
  client_secret_encrypted text not null,
  target_environment text not null default 'sandbox',
  base_url text not null default 'https://openapiuat.airtel.africa',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan_id text not null,
  payment_amount numeric(12,2) not null,
  payment_method text not null default 'mobile_money',
  payment_status text not null default 'PENDING',
  momo_provider text check (momo_provider in ('mtn', 'airtel')),
  reference_number text not null,
  external_id text,
  phone_number text,
  payer_message text,
  payee_note text,
  invoice_number text,
  financial_transaction_id text,
  failure_reason text,
  payment_date date,
  payment_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscription_payments_reference_idx
  on public.subscription_payments (reference_number);

create index if not exists subscription_payments_tenant_idx
  on public.subscription_payments (tenant_id);

alter table public.subscription_payments
  add column if not exists momo_provider text check (momo_provider in ('mtn', 'airtel'));

alter table public.mtn_momo_config enable row level security;
alter table public.airtel_money_config enable row level security;
alter table public.subscription_payments enable row level security;

drop policy if exists "mtn_momo_config owner" on public.mtn_momo_config;
create policy "mtn_momo_config owner" on public.mtn_momo_config
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "airtel_money_config owner" on public.airtel_money_config;
create policy "airtel_money_config owner" on public.airtel_money_config
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "subscription_payments tenant read" on public.subscription_payments;
create policy "subscription_payments tenant read" on public.subscription_payments
  for select using (
    public.is_member_of(auth.uid(), tenant_id)
    or public.is_super_admin(auth.uid())
  );

-- Inserts/updates run via edge function (service role, bypasses RLS)

-- Activate subscription after successful MoMo payment
create or replace function public.process_subscription_payment(
  _payment_id uuid,
  _financial_transaction_id text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _pay public.subscription_payments;
  _plan public.plan_id;
begin
  select * into _pay from public.subscription_payments where id = _payment_id;
  if not found then
    raise exception 'payment not found';
  end if;

  if _pay.payment_status <> 'SUCCESSFUL' then
    return;
  end if;

  begin
    _plan := _pay.plan_id::public.plan_id;
  exception when others then
    raise exception 'invalid plan on payment';
  end;

  insert into public.subscriptions (
    tenant_id, plan_id, started_at, renews_at, cancel_at_period_end,
    payment_method_kind, payment_method_tail, updated_at
  )
  values (
    _pay.tenant_id,
    _plan,
    now(),
    now() + interval '30 days',
    false,
    'mobile_money',
    right(coalesce(_pay.phone_number, '0000'), 4),
    now()
  )
  on conflict (tenant_id) do update set
    plan_id = excluded.plan_id,
    started_at = now(),
    renews_at = now() + interval '30 days',
    cancel_at_period_end = false,
    payment_method_kind = 'mobile_money',
    payment_method_tail = excluded.payment_method_tail,
    updated_at = now();
end;
$$;

create or replace function public.handle_failed_payment(
  _payment_id uuid,
  _failure_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.subscription_payments
     set failure_reason = coalesce(_failure_reason, failure_reason),
         updated_at = now()
   where id = _payment_id;
end;
$$;

grant execute on function public.process_subscription_payment(uuid, text) to service_role;
grant execute on function public.handle_failed_payment(uuid, text) to service_role;
