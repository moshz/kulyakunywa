-- Customer ordering + mobile money fields on venue_profiles
alter table public.venue_profiles
  add column if not exists ordering_settings jsonb not null default '{
    "allowSelfService": true,
    "requireStaffConfirmation": false,
    "showRunningTabToCustomer": true
  }'::jsonb,
  add column if not exists mtn_merchant_code text,
  add column if not exists airtel_merchant_code text;

comment on column public.venue_profiles.ordering_settings is
  'Customer QR ordering: allowSelfService, requireStaffConfirmation, showRunningTabToCustomer';
