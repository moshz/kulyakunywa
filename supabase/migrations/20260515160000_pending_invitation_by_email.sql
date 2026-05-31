-- Lookup a pending staff invite by work email (public join flow at /join).

create or replace function public.get_pending_invitation_by_email(p_email text)
returns table (
  invitation_id uuid,
  join_token uuid,
  tenant_id uuid,
  tenant_name text,
  tenant_slug text,
  invite_email text,
  invited_name text,
  role public.app_role,
  expires_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    i.id,
    i.token,
    i.tenant_id,
    t.name,
    t.slug,
    i.email,
    i.invited_name,
    i.role,
    i.expires_at
  from public.tenant_invitations i
  join public.tenants t on t.id = i.tenant_id
  where lower(trim(i.email)) = lower(trim(p_email))
    and i.status = 'pending'
    and i.expires_at > now()
  order by i.invited_at desc
  limit 1;
$$;

revoke all on function public.get_pending_invitation_by_email(text) from public;
grant execute on function public.get_pending_invitation_by_email(text) to anon, authenticated;
