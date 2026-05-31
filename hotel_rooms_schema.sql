-- Hotel Rooms Schema
-- Add hotel room management alongside existing table management

-- Create room status enum
DO $$ BEGIN
    CREATE TYPE public.room_status AS ENUM ('available', 'occupied', 'reserved', 'maintenance', 'out_of_order');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Create hotel_rooms table
CREATE TABLE IF NOT EXISTS public.hotel_rooms (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  branch_id     uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  number        text NOT NULL, -- Room numbers can be alphanumeric
  name          text, -- Optional room name/label
  type          text NOT NULL DEFAULT 'Standard', -- Room type
  status        public.room_status NOT NULL DEFAULT 'available',
  floor         integer NOT NULL DEFAULT 1,
  capacity      integer NOT NULL DEFAULT 2, -- Maximum occupancy
  amenities     text[], -- Array of amenities
  price_per_night numeric, -- Optional room rate
  description   text,
  active_tab_id uuid REFERENCES public.tabs(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  
  -- Ensure unique room numbers per tenant
  UNIQUE (tenant_id, number)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS hotel_rooms_tenant_idx ON public.hotel_rooms(tenant_id);
CREATE INDEX IF NOT EXISTS hotel_rooms_branch_idx ON public.hotel_rooms(branch_id);
CREATE INDEX IF NOT EXISTS hotel_rooms_status_idx ON public.hotel_rooms(tenant_id, status);
CREATE INDEX IF NOT EXISTS hotel_rooms_floor_idx ON public.hotel_rooms(tenant_id, floor);

-- Enable RLS for hotel_rooms
ALTER TABLE public.hotel_rooms ENABLE ROW LEVEL SECURITY;

-- Add RLS policies for hotel_rooms (similar to bar_tables)
DROP POLICY IF EXISTS "hotel_rooms tenant read" ON public.hotel_rooms;
DROP POLICY IF EXISTS "hotel_rooms manager write" ON public.hotel_rooms;
DROP POLICY IF EXISTS "hotel_rooms customer read" ON public.hotel_rooms;

-- Staff access policies
CREATE POLICY "hotel_rooms tenant read" ON public.hotel_rooms
  FOR SELECT USING (
    public.is_member_of(auth.uid(), tenant_id)
    OR public.is_super_admin(auth.uid())
  );

CREATE POLICY "hotel_rooms manager write" ON public.hotel_rooms
  FOR ALL USING (
    public.has_role(auth.uid(), tenant_id, 'admin')
    OR public.has_role(auth.uid(), tenant_id, 'manager')
    OR public.is_super_admin(auth.uid())
  )
  WITH CHECK (
    public.has_role(auth.uid(), tenant_id, 'admin')
    OR public.has_role(auth.uid(), tenant_id, 'manager')
    OR public.is_super_admin(auth.uid())
  );

-- Customer access policy (for room service ordering)
CREATE POLICY "hotel_rooms customer read" ON public.hotel_rooms
  FOR SELECT USING (true); -- Allow anonymous read access for customer ordering

-- Update tabs table to support room tabs
ALTER TABLE public.tabs 
ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.hotel_rooms(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS room_number text;

-- Create index for room tabs
CREATE INDEX IF NOT EXISTS tabs_room_idx ON public.tabs(room_id);

-- Update orders table to support room orders
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.hotel_rooms(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS room_number text;

-- Create index for room orders
CREATE INDEX IF NOT EXISTS orders_room_idx ON public.orders(room_id);

-- Update service_requests table to support room service
ALTER TABLE public.service_requests 
ADD COLUMN IF NOT EXISTS room_id uuid REFERENCES public.hotel_rooms(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS room_number text;

-- Create index for room service requests
CREATE INDEX IF NOT EXISTS service_requests_room_idx ON public.service_requests(room_id);

-- Add updated_at trigger for hotel_rooms
CREATE OR REPLACE FUNCTION public.update_hotel_rooms_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_hotel_rooms_updated_at ON public.hotel_rooms;
CREATE TRIGGER update_hotel_rooms_updated_at
  BEFORE UPDATE ON public.hotel_rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.update_hotel_rooms_updated_at();

-- Insert some sample room types for reference
INSERT INTO public.hotel_rooms (tenant_id, number, name, type, floor, capacity, amenities, description)
SELECT 
  t.id as tenant_id,
  '101' as number,
  'Standard Room' as name,
  'Standard' as type,
  1 as floor,
  2 as capacity,
  ARRAY['WiFi', 'AC', 'TV'] as amenities,
  'Comfortable standard room with essential amenities' as description
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.hotel_rooms hr WHERE hr.tenant_id = t.id
)
LIMIT 0; -- Set to 0 to prevent auto-insertion, remove LIMIT to auto-create sample rooms

COMMENT ON TABLE public.hotel_rooms IS 'Hotel room management for room service and guest ordering';
COMMENT ON COLUMN public.hotel_rooms.number IS 'Room number (can be alphanumeric like 101A, Presidential Suite)';
COMMENT ON COLUMN public.hotel_rooms.type IS 'Room category (Standard, Deluxe, Suite, Presidential, etc.)';
COMMENT ON COLUMN public.hotel_rooms.amenities IS 'Array of room amenities and features';
COMMENT ON COLUMN public.hotel_rooms.capacity IS 'Maximum guest occupancy for the room';