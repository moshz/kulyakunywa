import { supabase } from '@/utils/supabase';
import { removeSupabaseRealtimeChannelIfExists } from '@/utils/realtime-channel';
import { Order, OrderItem, OrderStatus, TableTab } from '@/types/bar';

export interface DatabaseOrder {
  id: string;
  tenant_id: string;
  tab_id: string;
  table_id: string;
  table_number: number;
  items: OrderItem[];
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  total: number;
  customer_name?: string;
  served_by?: string;
}

export class OrdersService {
  /** Normalize postgres_changes payload for the orders table (version-safe). */
  static parseOrdersRealtimePayload(payload: unknown): {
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

  static realtimeOrderTableId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.table_id ?? row.tableId;
    if (v == null) return undefined;
    return String(v);
  }

  static realtimeOrderRoomId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.room_id ?? row.roomId;
    if (v == null) return undefined;
    return String(v);
  }

  /** True when `id` looks like a Postgres-generated UUID (not a client temp id like `o173…`). */
  static isPersistedOrderId(id: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  }

  /**
   * After a full fetch from Supabase, keep in-memory-only rows (e.g. virtual service lines)
   * that are not present in `remote`.
   */
  static mergeRemoteOrdersWithEphemeralLocal(remote: Order[], previousLocal: Order[]): Order[] {
    const byId = new Map(remote.map((o) => [o.id, o]));
    const ephemeral = previousLocal.filter((o) => !this.isPersistedOrderId(o.id));
    const out = [...remote];
    for (const e of ephemeral) {
      if (!byId.has(e.id)) out.push(e);
    }
    out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return out;
  }

  /**
   * Create a new order in the database
   */
  static async createOrder(
    tenantId: string,
    tabId: string,
    seat: {
      tableId?: string;
      tableNumber?: number;
      roomId?: string;
      roomNumber?: string;
    },
    items: OrderItem[],
    customerName?: string,
    guestId?: string,
    status: OrderStatus = 'new'
  ): Promise<Order> {
    const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const now = new Date().toISOString();

    const orderData: Record<string, unknown> = {
      tenant_id: tenantId,
      tab_id: tabId,
      items: JSON.stringify(items), // Store as JSONB
      status,
      total,
      customer_name: customerName,
      created_at: now,
      updated_at: now,
    };

    if (seat.roomId) {
      orderData.room_id = seat.roomId;
      orderData.room_number = seat.roomNumber ?? seat.roomId;
      orderData.table_id = null;
      orderData.table_number = seat.tableNumber ?? 0;
    } else if (seat.tableId) {
      orderData.table_id = seat.tableId;
      orderData.table_number = seat.tableNumber ?? 0;
      orderData.room_id = null;
      orderData.room_number = null;
    } else {
      throw new Error('Order requires a table or room');
    }

    const { data, error } = await supabase
      .from('orders')
      .insert(orderData)
      .select()
      .single();

    if (error) {
      console.error('Error creating order:', error);
      throw new Error(`Failed to create order: ${error.message}`);
    }

    return this.transformDatabaseOrder(data);
  }

  /**
   * Update order status
   */
  static async updateOrderStatus(
    tenantId: string,
    orderId: string,
    status: OrderStatus,
    servedBy?: string
  ): Promise<Order> {
    const updates: any = {
      status,
      updated_at: new Date().toISOString(),
    };

    // Only add served_by if it's provided and valid
    if (servedBy && servedBy.trim()) {
      updates.served_by = servedBy;
    }

    const { data, error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', orderId)
      .eq('tenant_id', tenantId) // Critical: tenant isolation
      .select()
      .single();

    if (error) {
      console.error('Error updating order status:', error);
      throw new Error(`Failed to update order: ${error.message}`);
    }

    return this.transformDatabaseOrder(data);
  }

  /**
   * Get all orders for a tenant
   */
  static async getOrders(tenantId: string): Promise<Order[]> {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching orders:', error);
      throw new Error(`Failed to fetch orders: ${error.message}`);
    }

    return data.map(this.transformDatabaseOrder);
  }

  /**
   * Get orders for a specific table
   */
  static async getOrdersForTable(tenantId: string, tableId: string): Promise<Order[]> {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('table_id', tableId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching table orders:', error);
      throw new Error(`Failed to fetch table orders: ${error.message}`);
    }

    return data.map(this.transformDatabaseOrder);
  }

  static async getOrdersForRoom(tenantId: string, roomId: string): Promise<Order[]> {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('room_id', roomId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching room orders:', error);
      throw new Error(`Failed to fetch room orders: ${error.message}`);
    }

    return (data ?? []).map(this.transformDatabaseOrder);
  }

  /**
   * Get orders for a specific tab
   */
  static async getOrdersForTab(tenantId: string, tabId: string): Promise<Order[]> {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('tab_id', tabId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching tab orders:', error);
      throw new Error(`Failed to fetch tab orders: ${error.message}`);
    }

    return data.map(this.transformDatabaseOrder);
  }

  /**
   * Get orders for tables with guest IDs (for customer tracking)
   */
  static async getOrdersForGuest(tenantId: string, guestId: string): Promise<Order[]> {
    // First get tabs that contain this guest ID
    const { data: tabsData, error: tabsError } = await supabase
      .from('tabs')
      .select('id')
      .eq('tenant_id', tenantId)
      .contains('guest_ids', [guestId]);

    if (tabsError) {
      console.error('Error fetching guest tabs:', tabsError);
      throw new Error(`Failed to fetch guest tabs: ${tabsError.message}`);
    }

    if (!tabsData || tabsData.length === 0) {
      return [];
    }

    const tabIds = tabsData.map(tab => tab.id);

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('tab_id', tabIds)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching guest orders:', error);
      throw new Error(`Failed to fetch guest orders: ${error.message}`);
    }

    return data.map(this.transformDatabaseOrder);
  }

  /**
   * Subscribe to real-time order updates for a tenant.
   * @param channelSuffix Unique suffix per consumer (e.g. staff vs customer table) so channels do not clobber each other.
   */
  static subscribeToOrders(
    tenantId: string,
    onUpdate: (payload: any) => void,
    onError?: (error: any) => void,
    channelSuffix?: string,
    /** Called when the channel is ready (use for a quick reconcile after reconnect). */
    onSubscribed?: () => void
  ) {
    const subtopic = channelSuffix ? `orders-${tenantId}-${channelSuffix}` : `orders-${tenantId}`;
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
              table: 'orders',
              filter: `tenant_id=eq.${tenantId}`,
            },
            onUpdate
          )
          .subscribe((status, err) => {
            if (status === 'SUBSCRIBED') {
              console.log('Subscribed to order updates:', subtopic);
              onSubscribed?.();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              if (onError) onError(err ?? new Error(`orders realtime: ${status}`));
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
   * Transform database order to application format
   */
  static transformDatabaseOrder(dbOrder: any): Order {
    return {
      id: dbOrder.id,
      tabId: dbOrder.tab_id,
      tableId: dbOrder.table_id ?? undefined,
      tableNumber: dbOrder.table_number ?? undefined,
      roomId: dbOrder.room_id ?? undefined,
      roomNumber: dbOrder.room_number ?? undefined,
      items: typeof dbOrder.items === 'string' ? JSON.parse(dbOrder.items) : dbOrder.items,
      status: dbOrder.status,
      createdAt: dbOrder.created_at,
      updatedAt: dbOrder.updated_at,
      total: parseFloat(dbOrder.total),
      customerName: dbOrder.customer_name,
      servedBy: dbOrder.served_by,
    };
  }
}