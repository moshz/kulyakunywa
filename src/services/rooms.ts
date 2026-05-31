import { supabase } from '@/utils/supabase';
import { removeSupabaseRealtimeChannelIfExists } from '@/utils/realtime-channel';
import { HotelRoom, RoomStatus } from '@/types/bar';

export interface DatabaseRoom {
  id: string;
  tenant_id: string;
  branch_id?: string;
  number: string;
  name?: string;
  type: string;
  status: RoomStatus;
  floor: number;
  capacity: number;
  amenities?: string[];
  price_per_night?: number;
  description?: string;
  active_tab_id?: string;
  created_at: string;
  updated_at: string;
}

export class RoomsService {
  /** Normalize postgres_changes payload for the hotel_rooms table (version-safe). */
  static parseRoomsRealtimePayload(payload: unknown): {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE' | '';
    newRecord: Record<string, unknown> | null;
    oldRecord: Record<string, unknown> | null;
  } {
    const p = payload as Record<string, unknown> | null;
    const raw = p?.eventType ?? p?.event ?? '';
    const u = typeof raw === 'string' ? raw.toUpperCase() : '';
    const eventType =
      u === 'INSERT' || u === 'UPDATE' || u === 'DELETE' ? (u as 'INSERT' | 'UPDATE' | 'DELETE') : '';
    return {
      eventType,
      newRecord: (p?.new as Record<string, unknown>) ?? null,
      oldRecord: (p?.old as Record<string, unknown>) ?? null,
    };
  }

  static realtimeRoomTenantId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.tenant_id ?? row.tenantId;
    if (v == null) return undefined;
    return String(v);
  }

  /**
   * Get all rooms for a tenant with proper isolation
   */
  static async getRooms(tenantId: string, branchId?: string): Promise<HotelRoom[]> {
    let query = supabase
      .from('hotel_rooms')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('floor', { ascending: true })
      .order('number', { ascending: true });

    if (branchId) {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching rooms:', error);
      throw new Error(`Failed to fetch rooms: ${error.message}`);
    }

    return (data || []).map(this.mapDatabaseToHotelRoom);
  }

  /**
   * Create a new room with tenant isolation
   */
  static async createRoom(
    tenantId: string, 
    room: Omit<HotelRoom, 'id'>,
    branchId?: string
  ): Promise<HotelRoom> {
    const { data, error } = await supabase
      .from('hotel_rooms')
      .insert({
        tenant_id: tenantId,
        branch_id: branchId,
        number: room.number,
        name: room.name,
        type: room.type,
        status: room.status,
        floor: room.floor,
        capacity: room.capacity,
        amenities: room.amenities,
        price_per_night: room.pricePerNight,
        description: room.description,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating room:', error);
      throw new Error(`Failed to create room: ${error.message}`);
    }

    return this.mapDatabaseToHotelRoom(data);
  }

  /**
   * Update a room with tenant validation
   */
  static async updateRoom(
    tenantId: string,
    roomId: string,
    updates: Partial<HotelRoom>
  ): Promise<HotelRoom> {
    const { data, error } = await supabase
      .from('hotel_rooms')
      .update({
        number: updates.number,
        name: updates.name,
        type: updates.type,
        status: updates.status,
        floor: updates.floor,
        capacity: updates.capacity,
        amenities: updates.amenities,
        price_per_night: updates.pricePerNight,
        description: updates.description,
      })
      .eq('id', roomId)
      .eq('tenant_id', tenantId) // Critical: tenant isolation
      .select()
      .single();

    if (error) {
      console.error('Error updating room:', error);
      throw new Error(`Failed to update room: ${error.message}`);
    }

    return this.mapDatabaseToHotelRoom(data);
  }

  /**
   * Update room status with tenant validation
   */
  static async updateRoomStatus(
    tenantId: string,
    roomId: string,
    status: RoomStatus
  ): Promise<HotelRoom> {
    return this.updateRoom(tenantId, roomId, { status });
  }

  /**
   * Delete a room with tenant validation
   */
  static async deleteRoom(tenantId: string, roomId: string): Promise<void> {
    const { error } = await supabase
      .from('hotel_rooms')
      .delete()
      .eq('id', roomId)
      .eq('tenant_id', tenantId); // Critical: tenant isolation

    if (error) {
      console.error('Error deleting room:', error);
      throw new Error(`Failed to delete room: ${error.message}`);
    }
  }

  /**
   * Get a specific room by ID with tenant validation
   */
  static async getRoom(tenantId: string, roomId: string): Promise<HotelRoom | null> {
    const { data, error } = await supabase
      .from('hotel_rooms')
      .select('*')
      .eq('id', roomId)
      .eq('tenant_id', tenantId) // Critical: tenant isolation
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Room not found
      }
      console.error('Error fetching room:', error);
      throw new Error(`Failed to fetch room: ${error.message}`);
    }

    return this.mapDatabaseToHotelRoom(data);
  }

  /**
   * Get rooms by floor
   */
  static async getRoomsByFloor(tenantId: string, floor: number, branchId?: string): Promise<HotelRoom[]> {
    let query = supabase
      .from('hotel_rooms')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('floor', floor)
      .order('number', { ascending: true });

    if (branchId) {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching rooms by floor:', error);
      throw new Error(`Failed to fetch rooms: ${error.message}`);
    }

    return (data || []).map(this.mapDatabaseToHotelRoom);
  }

  /**
   * Map database room to HotelRoom interface
   */
  static mapDatabaseToHotelRoom(dbRoom: DatabaseRoom): HotelRoom {
    return {
      id: dbRoom.id,
      tenantId: dbRoom.tenant_id,
      branchId: dbRoom.branch_id,
      number: dbRoom.number,
      name: dbRoom.name,
      type: dbRoom.type,
      status: dbRoom.status,
      floor: dbRoom.floor,
      capacity: dbRoom.capacity,
      amenities: dbRoom.amenities,
      pricePerNight: dbRoom.price_per_night,
      description: dbRoom.description,
      activeTabId: dbRoom.active_tab_id,
    };
  }

  /**
   * Subscribe to real-time room updates for a tenant.
   * @param channelSuffix Unique suffix per consumer so channels do not clobber each other.
   */
  static subscribeToRooms(
    tenantId: string,
    onUpdate: (payload: any) => void,
    onError?: (error: any) => void,
    channelSuffix?: string,
    /** Called when the channel is ready (use for a quick reconcile after reconnect). */
    onSubscribed?: () => void
  ) {
    const subtopic = channelSuffix ? `rooms-${tenantId}-${channelSuffix}` : `rooms-${tenantId}`;
    let active: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    void (async () => {
      try {
        await removeSupabaseRealtimeChannelIfExists(subtopic);
        if (cancelled) return;

        const channel = supabase
          .channel(subtopic)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'hotel_rooms',
              filter: `tenant_id=eq.${tenantId}`,
            },
            onUpdate
          )
          .subscribe((status, err) => {
            if (status === 'SUBSCRIBED') {
              console.log('Subscribed to room updates:', subtopic);
              onSubscribed?.();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              if (onError) onError(err ?? new Error(`rooms realtime: ${status}`));
              onSubscribed?.();
            }
          });
        if (cancelled) {
          void supabase.removeChannel(channel);
          return;
        }
        active = channel;
      } catch (e) {
        if (onError) onError(e);
      }
    })();

    return () => {
      cancelled = true;
      const ch = active;
      active = null;
      if (ch) void supabase.removeChannel(ch);
    };
  }
}