-- Lets the sign-up form detect duplicate emails before calling auth.signUp.
-- SECURITY DEFINER reads auth.users; grant execute only to anon + authenticated.
CREATE OR REPLACE FUNCTION public.check_email_in_use(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE lower(btrim(email)) = lower(btrim(p_email))
  );
$$;

REVOKE ALL ON FUNCTION public.check_email_in_use(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_email_in_use(text) TO anon;
GRANT EXECUTE ON FUNCTION public.check_email_in_use(text) TO authenticated;
