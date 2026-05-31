import { supabase } from '@/utils/supabase';
import { removeSupabaseRealtimeChannelIfExists } from '@/utils/realtime-channel';

export type ServiceRequestType = 'waiter' | 'bill' | 'water';

export interface ServiceRequest {
  id: string;
  tenantId: string;
  tabId: string;
  tableId: string;
  tableNumber: number;
  roomId?: string;
  roomNumber?: string;
  type: ServiceRequestType;
  note?: string;
  chargedAmount?: number;
  split?: {
    people: number;
    method: 'equal' | 'custom';
    amounts?: number[];
  };
  acknowledgedAt?: string;
  resolved: boolean;
  createdAt: string;
}

export interface DatabaseServiceRequest {
  id: string;
  tenant_id: string;
  tab_id: string;
  table_id: string | null;
  table_number: number | null;
  room_id: string | null;
  room_number: string | null;
  type: ServiceRequestType;
  note?: string;
  charged_amount?: number;
  split?: any;
  acknowledged_at?: string;
  resolved: boolean;
  created_at: string;
}

export class ServiceRequestsService {
  /** Normalize postgres_changes payload for `service_requests` (version-safe). */
  static parseServiceRequestsRealtimePayload(payload: unknown): {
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

  static realtimeServiceRequestTableId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.table_id ?? row.tableId;
    if (v == null) return undefined;
    return String(v);
  }

  static realtimeServiceRequestRoomId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.room_id ?? row.roomId;
    if (v == null) return undefined;
    return String(v);
  }

  /**
   * Create a new service request
   */
  static async createServiceRequest(
    tenantId: string,
    tabId: string,
    seat: {
      tableId?: string;
      tableNumber?: number;
      roomId?: string;
      roomNumber?: string;
    },
    type: ServiceRequestType,
    note?: string,
    chargedAmount?: number,
    split?: ServiceRequest['split']
  ): Promise<ServiceRequest> {
    const requestData: Record<string, unknown> = {
      tenant_id: tenantId,
      tab_id: tabId,
      type,
      note,
      charged_amount: chargedAmount,
      split: split ? JSON.stringify(split) : null,
      resolved: false,
      created_at: new Date().toISOString(),
    };

    if (seat.roomId) {
      requestData.room_id = seat.roomId;
      requestData.room_number = seat.roomNumber ?? seat.roomId;
      requestData.table_id = null;
      requestData.table_number = seat.tableNumber ?? 0;
    } else if (seat.tableId) {
      requestData.table_id = seat.tableId;
      requestData.table_number = seat.tableNumber ?? 0;
      requestData.room_id = null;
      requestData.room_number = null;
    } else {
      throw new Error('Service request requires a table or room');
    }

    const { data, error } = await supabase
      .from('service_requests')
      .insert(requestData)
      .select()
      .single();

    if (error) {
      console.error('Error creating service request:', error);
      throw new Error(`Failed to create service request: ${error.message}`);
    }

    return this.transformDatabaseServiceRequest(data);
  }

  /**
   * Get service requests for a tenant
   */
  static async getServiceRequests(tenantId: string, resolved?: boolean): Promise<ServiceRequest[]> {
    let query = supabase
      .from('service_requests')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (resolved !== undefined) {
      query = query.eq('resolved', resolved);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching service requests:', error);
      throw new Error(`Failed to fetch service requests: ${error.message}`);
    }

    return data.map(this.transformDatabaseServiceRequest);
  }

  /**
   * Get service requests for a specific table/tab
   */
  static async getServiceRequestsForTable(tenantId: string, tableId: string): Promise<ServiceRequest[]> {
    const { data, error } = await supabase
      .from('service_requests')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('table_id', tableId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching table service requests:', error);
      throw new Error(`Failed to fetch table service requests: ${error.message}`);
    }

    return data.map(this.transformDatabaseServiceRequest);
  }

  static async getServiceRequestsForRoom(tenantId: string, roomId: string): Promise<ServiceRequest[]> {
    const { data, error } = await supabase
      .from('service_requests')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('room_id', roomId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching room service requests:', error);
      throw new Error(`Failed to fetch room service requests: ${error.message}`);
    }

    return (data ?? []).map(this.transformDatabaseServiceRequest);
  }

  /**
   * Acknowledge a service request (staff has seen it)
   */
  static async acknowledgeServiceRequest(tenantId: string, requestId: string): Promise<ServiceRequest> {
    const { data, error } = await supabase
      .from('service_requests')
      .update({ 
        acknowledged_at: new Date().toISOString() 
      })
      .eq('id', requestId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) {
      console.error('Error acknowledging service request:', error);
      throw new Error(`Failed to acknowledge service request: ${error.message}`);
    }

    return this.transformDatabaseServiceRequest(data);
  }

  /**
   * Resolve a service request (staff has completed it)
   */
  static async resolveServiceRequest(tenantId: string, requestId: string): Promise<ServiceRequest> {
    const { data, error } = await supabase
      .from('service_requests')
      .update({ 
        resolved: true,
        acknowledged_at: new Date().toISOString() // Also acknowledge when resolving
      })
      .eq('id', requestId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) {
      console.error('Error resolving service request:', error);
      throw new Error(`Failed to resolve service request: ${error.message}`);
    }

    return this.transformDatabaseServiceRequest(data);
  }

  /**
   * Subscribe to real-time service request updates
   */
  static subscribeToServiceRequests(
    tenantId: string,
    onUpdate: (payload: any) => void,
    onError?: (error: any) => void,
    channelSuffix?: string,
    onSubscribed?: () => void
  ) {
    const subtopic = channelSuffix
      ? `service-requests-${tenantId}-${channelSuffix}`
      : `service-requests-${tenantId}`;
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
              table: 'service_requests',
              filter: `tenant_id=eq.${tenantId}`,
            },
            onUpdate
          )
          .subscribe((status, err) => {
            if (status === 'SUBSCRIBED') {
              console.log('Subscribed to service request updates:', subtopic);
              onSubscribed?.();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              if (onError) onError(err ?? new Error(`service_requests realtime: ${status}`));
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

  /**
   * Transform database service request to application format
   */
  static transformDatabaseServiceRequest(dbRequest: any): ServiceRequest {
    return {
      id: dbRequest.id,
      tenantId: dbRequest.tenant_id,
      tabId: dbRequest.tab_id,
      tableId: dbRequest.table_id,
      tableNumber: dbRequest.table_number,
      roomId: dbRequest.room_id ?? undefined,
      roomNumber: dbRequest.room_number ?? undefined,
      type: dbRequest.type,
      note: dbRequest.note,
      chargedAmount: dbRequest.charged_amount ? parseFloat(dbRequest.charged_amount) : undefined,
      split: dbRequest.split ? (typeof dbRequest.split === 'string' ? JSON.parse(dbRequest.split) : dbRequest.split) : undefined,
      acknowledgedAt: dbRequest.acknowledged_at,
      resolved: dbRequest.resolved,
      createdAt: dbRequest.created_at,
    };
  }
}