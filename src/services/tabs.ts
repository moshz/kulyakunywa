import { supabase } from '@/utils/supabase';
import { removeSupabaseRealtimeChannelIfExists } from '@/utils/realtime-channel';
import { TableTab } from '@/types/bar';

export interface DatabaseTab {
  id: string;
  tenant_id: string;
  table_id?: string | null;
  table_number?: number | null;
  room_id?: string | null;
  room_number?: string | null;
  opened_at: string;
  closed_at?: string;
  last_activity_at: string;
  customer_name?: string;
  party_size?: number;
  letter?: string;
  guest_ids?: string[];
}

export class TabsService {
  /**
   * Create a new tab
   */
  static async createTab(
    tenantId: string,
    tableId: string,
    tableNumber: number,
    guestId: string,
    partySize?: number,
    customerName?: string
  ): Promise<TableTab> {
    const n = Number(tableNumber);
    if (!Number.isFinite(n) || n < 1) {
      throw new Error(
        `Invalid table number (${String(tableNumber)}). Use the venue table's numeric label (e.g. Table 5 → 5), not the internal id.`
      );
    }
    const resolvedNumber = Math.floor(n);

    const now = new Date().toISOString();
    
    // Get existing tabs for this table to determine letter
    const existingTabs = await this.getOpenTabsForTable(tenantId, tableId);
    const usedLetters = new Set(existingTabs.map(t => t.letter).filter(Boolean));
    const letters = 'ABCDEFGHIJKLMNOP';
    let letter = 'A';
    for (const l of letters) {
      if (!usedLetters.has(l)) {
        letter = l;
        break;
      }
    }

    const tabData = {
      tenant_id: tenantId,
      table_id: tableId,
      table_number: resolvedNumber,
      opened_at: now,
      last_activity_at: now,
      customer_name: customerName,
      party_size: partySize,
      letter,
      guest_ids: [guestId],
    };

    const { data, error } = await supabase
      .from('tabs')
      .insert(tabData)
      .select()
      .single();

    if (error) {
      console.error('Error creating tab:', error);
      throw new Error(`Failed to create tab: ${error.message}`);
    }

    return this.transformDatabaseTab(data);
  }

  /**
   * Create a room-service tab (hotel in-room ordering).
   */
  static async createRoomTab(
    tenantId: string,
    roomId: string,
    roomNumber: string,
    guestId: string,
    partySize?: number,
    customerName?: string
  ): Promise<TableTab> {
    const now = new Date().toISOString();
    const existingTabs = await this.getOpenTabsForRoom(tenantId, roomId);
    const usedLetters = new Set(existingTabs.map((t) => t.letter).filter(Boolean));
    const letters = 'ABCDEFGHIJKLMNOP';
    let letter = 'A';
    for (const l of letters) {
      if (!usedLetters.has(l)) {
        letter = l;
        break;
      }
    }

    const tabData = {
      tenant_id: tenantId,
      room_id: roomId,
      room_number: roomNumber,
      table_number: 0,
      opened_at: now,
      last_activity_at: now,
      customer_name: customerName,
      party_size: partySize,
      letter,
      guest_ids: [guestId],
    };

    const { data, error } = await supabase
      .from('tabs')
      .insert(tabData)
      .select()
      .single();

    if (error) {
      console.error('Error creating room tab:', error);
      throw new Error(`Failed to create room tab: ${error.message}`);
    }

    return this.transformDatabaseTab(data);
  }

  /**
   * All open tabs for a tenant (floor plan / staff tables).
   */
  static async getOpenTabs(tenantId: string): Promise<TableTab[]> {
    const { data, error } = await supabase
      .from('tabs')
      .select('*')
      .eq('tenant_id', tenantId)
      .is('closed_at', null)
      .order('opened_at', { ascending: false });

    if (error) {
      console.error('Error fetching open tabs:', error);
      throw new Error(`Failed to fetch open tabs: ${error.message}`);
    }

    return (data ?? []).map(this.transformDatabaseTab);
  }

  /**
   * Get all tabs for a tenant
   */
  static async getTabs(tenantId: string): Promise<TableTab[]> {
    const { data, error } = await supabase
      .from('tabs')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('opened_at', { ascending: false });

    if (error) {
      console.error('Error fetching tabs:', error);
      throw new Error(`Failed to fetch tabs: ${error.message}`);
    }

    return data.map(this.transformDatabaseTab);
  }

  /**
   * Get open tabs for a specific table
   */
  static async getOpenTabsForTable(tenantId: string, tableId: string): Promise<TableTab[]> {
    const { data, error } = await supabase
      .from('tabs')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('table_id', tableId)
      .is('closed_at', null)
      .order('opened_at', { ascending: false });

    if (error) {
      console.error('Error fetching table tabs:', error);
      throw new Error(`Failed to fetch table tabs: ${error.message}`);
    }

    return data.map(this.transformDatabaseTab);
  }

  /**
   * Get open tabs for a specific room
   */
  static async getOpenTabsForRoom(tenantId: string, roomId: string): Promise<TableTab[]> {
    const { data, error } = await supabase
      .from('tabs')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('room_id', roomId)
      .is('closed_at', null)
      .order('opened_at', { ascending: false });

    if (error) {
      console.error('Error fetching room tabs:', error);
      throw new Error(`Failed to fetch room tabs: ${error.message}`);
    }

    return (data ?? []).map(this.transformDatabaseTab);
  }

  /**
   * Find open tab for a guest
   */
  static async findOpenTabForGuest(tenantId: string, guestId: string): Promise<TableTab | null> {
    const { data, error } = await supabase
      .from('tabs')
      .select('*')
      .eq('tenant_id', tenantId)
      .contains('guest_ids', [guestId])
      .is('closed_at', null)
      .order('last_activity_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error finding guest tab:', error);
      throw new Error(`Failed to find guest tab: ${error.message}`);
    }

    return data ? this.transformDatabaseTab(data) : null;
  }

  /** Single open tab by id (for move-tab validation against DB). */
  static async getOpenTabById(tenantId: string, tabId: string): Promise<TableTab | null> {
    const { data, error } = await supabase
      .from("tabs")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", tabId)
      .is("closed_at", null)
      .maybeSingle();

    if (error) {
      console.error("Error fetching tab by id:", error);
      throw new Error(`Failed to load tab: ${error.message}`);
    }

    return data ? this.transformDatabaseTab(data) : null;
  }

  /**
   * Move an open tab to another table (updates tab, orders, and service_requests for realtime sync).
   */
  static async moveTabToTable(
    tenantId: string,
    tabId: string,
    newTableId: string,
    newTableNumber: number
  ): Promise<TableTab> {
    const openOnNew = await this.getOpenTabsForTable(tenantId, newTableId);
    const usedLetters = new Set(openOnNew.map((t) => t.letter).filter(Boolean));
    const letters = "ABCDEFGHIJKLMNOP";
    let letter = "A";
    for (const l of letters) {
      if (!usedLetters.has(l)) {
        letter = l;
        break;
      }
    }

    const now = new Date().toISOString();

    const { data: tabRow, error: tabError } = await supabase
      .from("tabs")
      .update({
        table_id: newTableId,
        table_number: newTableNumber,
        letter,
        last_activity_at: now,
      })
      .eq("id", tabId)
      .eq("tenant_id", tenantId)
      .is("closed_at", null)
      .select()
      .single();

    if (tabError) {
      console.error("Error moving tab:", tabError);
      throw new Error(`Failed to move tab: ${tabError.message}`);
    }

    const { error: ordersError } = await supabase
      .from("orders")
      .update({
        table_id: newTableId,
        table_number: newTableNumber,
        room_id: null,
        room_number: null,
        updated_at: now,
      })
      .eq("tenant_id", tenantId)
      .eq("tab_id", tabId);

    if (ordersError) {
      console.error("Error repointing orders after tab move:", ordersError);
      throw new Error(`Tab moved but orders failed to update: ${ordersError.message}`);
    }

    const { error: srError } = await supabase
      .from("service_requests")
      .update({
        table_id: newTableId,
        table_number: newTableNumber,
        room_id: null,
        room_number: null,
      })
      .eq("tenant_id", tenantId)
      .eq("tab_id", tabId);

    if (srError) {
      console.error("Error repointing service requests after tab move:", srError);
      throw new Error(`Tab moved but requests failed to update: ${srError.message}`);
    }

    return this.transformDatabaseTab(tabRow);
  }

  /**
   * Move an open tab to another room (updates tab, orders, and service_requests for realtime sync).
   */
  static async moveTabToRoom(
    tenantId: string,
    tabId: string,
    newRoomId: string,
    newRoomNumber: string
  ): Promise<TableTab> {
    const openOnNew = await this.getOpenTabsForRoom(tenantId, newRoomId);
    const usedLetters = new Set(openOnNew.map((t) => t.letter).filter(Boolean));
    const letters = "ABCDEFGHIJKLMNOP";
    let letter = "A";
    for (const l of letters) {
      if (!usedLetters.has(l)) {
        letter = l;
        break;
      }
    }

    const now = new Date().toISOString();

    const { data: tabRow, error: tabError } = await supabase
      .from("tabs")
      .update({
        room_id: newRoomId,
        room_number: newRoomNumber,
        table_id: null,
        table_number: 0,
        letter,
        last_activity_at: now,
      })
      .eq("id", tabId)
      .eq("tenant_id", tenantId)
      .is("closed_at", null)
      .select()
      .single();

    if (tabError) {
      console.error("Error moving tab to room:", tabError);
      throw new Error(`Failed to move tab: ${tabError.message}`);
    }

    const { error: ordersError } = await supabase
      .from("orders")
      .update({
        room_id: newRoomId,
        room_number: newRoomNumber,
        table_id: null,
        table_number: 0,
        updated_at: now,
      })
      .eq("tenant_id", tenantId)
      .eq("tab_id", tabId);

    if (ordersError) {
      console.error("Error repointing orders after tab move:", ordersError);
      throw new Error(`Tab moved but orders failed to update: ${ordersError.message}`);
    }

    const { error: srError } = await supabase
      .from("service_requests")
      .update({
        room_id: newRoomId,
        room_number: newRoomNumber,
        table_id: null,
        table_number: 0,
      })
      .eq("tenant_id", tenantId)
      .eq("tab_id", tabId);

    if (srError) {
      console.error("Error repointing service requests after tab move:", srError);
      throw new Error(`Tab moved but requests failed to update: ${srError.message}`);
    }

    return this.transformDatabaseTab(tabRow);
  }

  /**
   * Add guest to existing tab
   */
  static async addGuestToTab(tenantId: string, tabId: string, guestId: string): Promise<TableTab> {
    // First get the current tab to get existing guest IDs
    const { data: currentTab, error: fetchError } = await supabase
      .from('tabs')
      .select('guest_ids')
      .eq('id', tabId)
      .eq('tenant_id', tenantId)
      .single();

    if (fetchError) {
      console.error('Error fetching current tab:', fetchError);
      throw new Error(`Failed to fetch tab: ${fetchError.message}`);
    }

    const currentGuestIds = currentTab.guest_ids || [];
    const updatedGuestIds = Array.from(new Set([...currentGuestIds, guestId]));

    const { data, error } = await supabase
      .from('tabs')
      .update({ 
        guest_ids: updatedGuestIds,
        last_activity_at: new Date().toISOString()
      })
      .eq('id', tabId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) {
      console.error('Error adding guest to tab:', error);
      throw new Error(`Failed to add guest to tab: ${error.message}`);
    }

    return this.transformDatabaseTab(data);
  }

  /**
   * Update tab activity timestamp
   */
  static async updateTabActivity(tenantId: string, tabId: string): Promise<void> {
    const { error } = await supabase
      .from('tabs')
      .update({ last_activity_at: new Date().toISOString() })
      .eq('id', tabId)
      .eq('tenant_id', tenantId);

    if (error) {
      console.error('Error updating tab activity:', error);
      throw new Error(`Failed to update tab activity: ${error.message}`);
    }
  }

  /**
   * Remove a guest from an open tab; closes the tab if they were the only guest.
   */
  static async removeGuestFromTab(
    tenantId: string,
    tabId: string,
    guestId: string
  ): Promise<void> {
    const tab = await this.getOpenTabById(tenantId, tabId);
    if (!tab) return;

    const remaining = (tab.guestIds ?? []).filter((id) => id !== guestId);
    if (remaining.length === 0) {
      await this.closeTab(tenantId, tabId);
      return;
    }

    const { error } = await supabase
      .from("tabs")
      .update({ guest_ids: remaining, last_activity_at: new Date().toISOString() })
      .eq("id", tabId)
      .eq("tenant_id", tenantId);

    if (error) {
      console.error("Error removing guest from tab:", error);
      throw new Error(`Failed to update tab: ${error.message}`);
    }
  }

  /**
   * Merge source tab into target: repoint orders/requests, combine guests, close source.
   */
  static async mergeTabs(
    tenantId: string,
    sourceTabId: string,
    targetTabId: string
  ): Promise<void> {
    const [source, target] = await Promise.all([
      this.getOpenTabById(tenantId, sourceTabId),
      this.getOpenTabById(tenantId, targetTabId),
    ]);
    if (!source || !target || sourceTabId === targetTabId) {
      throw new Error('Cannot merge these tabs');
    }

    const now = new Date().toISOString();
    const mergedGuests = Array.from(
      new Set([...(target.guestIds ?? []), ...(source.guestIds ?? [])])
    );
    const mergedParty = (target.partySize ?? 1) + (source.partySize ?? 1);

    const { error: ordersError } = await supabase
      .from('orders')
      .update({
        tab_id: targetTabId,
        table_id: target.tableId,
        table_number: target.tableNumber,
        updated_at: now,
      })
      .eq('tenant_id', tenantId)
      .eq('tab_id', sourceTabId);

    if (ordersError) {
      console.error('Error merging tab orders:', ordersError);
      throw new Error(`Failed to merge orders: ${ordersError.message}`);
    }

    const { error: srError } = await supabase
      .from('service_requests')
      .update({
        tab_id: targetTabId,
        table_id: target.tableId,
        table_number: target.tableNumber,
      })
      .eq('tenant_id', tenantId)
      .eq('tab_id', sourceTabId);

    if (srError) {
      console.error('Error merging service requests:', srError);
      throw new Error(`Failed to merge requests: ${srError.message}`);
    }

    const { error: targetError } = await supabase
      .from('tabs')
      .update({
        guest_ids: mergedGuests,
        party_size: mergedParty,
        last_activity_at: now,
      })
      .eq('id', targetTabId)
      .eq('tenant_id', tenantId);

    if (targetError) {
      console.error('Error updating target tab after merge:', targetError);
      throw new Error(`Failed to update target tab: ${targetError.message}`);
    }

    await this.closeTab(tenantId, sourceTabId);
  }

  /**
   * Subscribe to tab changes for a tenant.
   */
  static subscribeToTabs(
    tenantId: string,
    onUpdate: (payload: unknown) => void,
    onError?: (error: unknown) => void,
    channelSuffix?: string,
    onSubscribed?: () => void
  ) {
    const subtopic = channelSuffix ? `tabs-${tenantId}-${channelSuffix}` : `tabs-${tenantId}`;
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
              table: 'tabs',
              filter: `tenant_id=eq.${tenantId}`,
            },
            onUpdate
          )
          .subscribe((status, err) => {
            if (status === 'SUBSCRIBED') {
              onSubscribed?.();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              onError?.(err ?? new Error(`tabs realtime: ${status}`));
              onSubscribed?.();
            }
          });
        if (cancelled) {
          void supabase.removeChannel(channel);
          return;
        }
        active = channel;
      } catch (e) {
        onError?.(e);
      }
    })();

    return () => {
      cancelled = true;
      if (active) void supabase.removeChannel(active);
    };
  }

  /**
   * Close a tab
   */
  static async closeTab(tenantId: string, tabId: string): Promise<TableTab> {
    const { data, error } = await supabase
      .from('tabs')
      .update({ closed_at: new Date().toISOString() })
      .eq('id', tabId)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) {
      console.error('Error closing tab:', error);
      throw new Error(`Failed to close tab: ${error.message}`);
    }

    return this.transformDatabaseTab(data);
  }

  /**
   * Transform database tab to application format
   */
  static transformDatabaseTab(dbTab: DatabaseTab): TableTab {
    return {
      id: dbTab.id,
      tableId: dbTab.table_id ?? undefined,
      tableNumber: dbTab.table_number ?? undefined,
      roomId: dbTab.room_id ?? undefined,
      roomNumber: dbTab.room_number ?? undefined,
      openedAt: dbTab.opened_at,
      closedAt: dbTab.closed_at,
      lastActivityAt: dbTab.last_activity_at,
      customerName: dbTab.customer_name,
      partySize: dbTab.party_size,
      letter: dbTab.letter,
      guestIds: dbTab.guest_ids || [],
    };
  }
}