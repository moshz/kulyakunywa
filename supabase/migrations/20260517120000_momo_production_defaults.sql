-- Default MoMo config columns to production (Uganda live) for new rows.
alter table public.mtn_momo_config
  alter column target_environment set default 'mtnuganda',
  alter column base_url set default 'https://proxy.momoapi.mtn.com';

alter table public.airtel_money_config
  alter column target_environment set default 'production',
  alter column base_url set default 'https://openapi.airtel.africa';
