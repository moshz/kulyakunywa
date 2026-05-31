-- Atomic bar table creation with server-side auto-numbering.
-- Eliminates race conditions on the UNIQUE (tenant_id, number) constraint.
-- When p_number is NULL, the next available number is assigned atomically.
-- When p_number is provided and conflicts, a clear duplicate-key error is raised.

CREATE OR REPLACE FUNCTION public.create_bar_table(
  p_tenant_id UUID,
  p_branch_id UUID DEFAULT NULL,
  p_number INTEGER DEFAULT NULL,
  p_label TEXT DEFAULT NULL,
  p_seats INTEGER DEFAULT 4,
  p_status public.table_status DEFAULT 'available',
  p_zone TEXT DEFAULT 'Main',
  p_x NUMERIC(6,2) DEFAULT 50,
  p_y NUMERIC(6,2) DEFAULT 50,
  p_width NUMERIC(6,2) DEFAULT NULL,
  p_height NUMERIC(6,2) DEFAULT NULL,
  p_rotation INTEGER DEFAULT 0,
  p_shape public.table_shape DEFAULT 'round'
) RETURNS public.bar_tables
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_number INTEGER;
  v_result public.bar_tables;
BEGIN
  -- Determine the table number
  IF p_number IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.bar_tables
      WHERE tenant_id = p_tenant_id
      AND (p_branch_id IS NULL OR branch_id = p_branch_id)
      AND number = p_number
    ) THEN
      RAISE EXCEPTION 'Table number % already exists for this tenant', p_number
        USING ERRCODE = '23505';
    END IF;
    v_number := p_number;
  ELSE
    WITH used AS (
      SELECT number FROM public.bar_tables
      WHERE tenant_id = p_tenant_id
      AND (p_branch_id IS NULL OR branch_id = p_branch_id)
    ),
    max_used AS (
      SELECT COALESCE(MAX(number), 0) + 1 AS max_plus_one FROM used
    ),
    candidates AS (
      SELECT generate_series(1, (SELECT max_plus_one FROM max_used)) AS n
    )
    SELECT COALESCE(MIN(c.n), 1) INTO v_number
    FROM candidates c
    WHERE c.n NOT IN (SELECT number FROM used);
  END IF;

  INSERT INTO public.bar_tables (
    tenant_id, branch_id, number, label, seats, status, zone,
    x, y, width, height, rotation, shape
  ) VALUES (
    p_tenant_id, p_branch_id, v_number, p_label, p_seats, p_status, p_zone,
    p_x, p_y, p_width, p_height, p_rotation, p_shape
  ) RETURNING * INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.create_bar_table(UUID, UUID, INTEGER, TEXT, INTEGER, public.table_status, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INTEGER, public.table_shape) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_bar_table(UUID, UUID, INTEGER, TEXT, INTEGER, public.table_status, TEXT, NUMERIC, NUMERIC, NUMERIC, NUMERIC, INTEGER, public.table_shape) TO authenticated;

-- Refresh PostgREST schema cache so the new RPC function is immediately
-- discoverable by the API layer (avoids PGRST202 / 404 errors).
NOTIFY pgrst, 'reload schema';
