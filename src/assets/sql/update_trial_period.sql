-- =====================================================================
--  Update Trial Period from 14 days to 7 days
-- ---------------------------------------------------------------------
--  This migration updates the trial period and existing trial subscriptions
-- =====================================================================

-- Update the plans table to reflect 7-day trial
UPDATE public.plans 
SET 
  tagline = '7 days, full Premium access',
  features = jsonb_set(
    features,
    '{3,label}',
    '"Auto-converts to Basic after 7 days"'
  )
WHERE id = 'trial';

-- Update existing trial subscriptions that haven't expired yet
-- This adjusts their renewal date to be 7 days from when they started
-- instead of 14 days (only for active trials)
UPDATE public.subscriptions 
SET renews_at = started_at + interval '7 days'
WHERE plan_id = 'trial' 
  AND renews_at > NOW() -- Only update active trials
  AND started_at + interval '7 days' > NOW(); -- Only if 7-day period hasn't passed

-- Verification query - check updated plans
SELECT id, name, tagline, features->>3 as auto_convert_feature 
FROM public.plans 
WHERE id = 'trial';

-- Verification query - check updated subscriptions
SELECT 
  s.tenant_id,
  t.name as tenant_name,
  s.plan_id,
  s.started_at,
  s.renews_at,
  EXTRACT(days FROM (s.renews_at - s.started_at)) as trial_days,
  CASE 
    WHEN s.renews_at > NOW() THEN 'Active'
    ELSE 'Expired'
  END as status
FROM public.subscriptions s
JOIN public.tenants t ON t.id = s.tenant_id
WHERE s.plan_id = 'trial'
ORDER BY s.started_at DESC;

-- Summary
SELECT 
  'Trial period updated from 14 days to 7 days' as change,
  COUNT(*) as affected_subscriptions
FROM public.subscriptions 
WHERE plan_id = 'trial';