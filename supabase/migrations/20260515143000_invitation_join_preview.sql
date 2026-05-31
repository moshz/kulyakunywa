-- Public-safe invitation lookup for staff join links (/join/:token).
-- Uses the existing tenant_invitations.token column (uuid).

create or replace function public.get_invitation_by_join_token(p_token uuid)
returns table (
  invitation_id uuid,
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
    i.tenant_id,
    t.name,
    t.slug,
    i.email,
    i.invited_name,
    i.role,
    i.expires_at
  from public.tenant_invitations i
  join public.tenants t on t.id = i.tenant_id
  where i.token = p_token
    and i.status = 'pending'
    and i.expires_at > now();
$$;

revoke all on function public.get_invitation_by_join_token(uuid) from public;
grant execute on function public.get_invitation_by_join_token(uuid) to anon, authenticated;
