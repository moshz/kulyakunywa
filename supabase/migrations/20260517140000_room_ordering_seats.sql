-- Room-service ordering: tabs/orders/requests may reference a room without a table.

ALTER TABLE public.tabs
  ALTER COLUMN table_id DROP NOT NULL;

ALTER TABLE public.orders
  ALTER COLUMN table_id DROP NOT NULL;

ALTER TABLE public.service_requests
  ALTER COLUMN table_id DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.tabs
    ADD CONSTRAINT tabs_seat_target_check
    CHECK (table_id IS NOT NULL OR room_id IS NOT NULL);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_seat_target_check
    CHECK (table_id IS NOT NULL OR room_id IS NOT NULL);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE public.service_requests
    ADD CONSTRAINT service_requests_seat_target_check
    CHECK (table_id IS NOT NULL OR room_id IS NOT NULL);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
