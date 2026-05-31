import { supabase } from '@/utils/supabase';
import { removeSupabaseRealtimeChannelIfExists } from '@/utils/realtime-channel';
import { BarTable, TableStatus } from '@/types/bar';

export interface DatabaseTable {
  id: string;
  tenant_id: string;
  branch_id?: string;
  number: number;
  label?: string;
  seats: number;
  status: TableStatus;
  zone: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  rotation?: number;
  shape: 'round' | 'square';
  active_tab_id?: string;
  created_at: string;
}

export class TablesService {
  /** Normalize postgres_changes payload for the bar_tables table (version-safe). */
  static parseTablesRealtimePayload(payload: unknown): {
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

  static realtimeTableTenantId(row: Record<string, unknown> | null): string | undefined {
    if (!row) return undefined;
    const v = row.tenant_id ?? row.tenantId;
    if (v == null) return undefined;
    return String(v);
  }
  /**
   * Get all tables for a tenant with proper isolation
   */
  static async getTables(tenantId: string, branchId?: string): Promise<BarTable[]> {
    let query = supabase
      .from('bar_tables')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('number');

    if (branchId) {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching tables:', error);
      throw new Error(`Failed to fetch tables: ${error.message}`);
    }

    return (data || []).map(this.mapDatabaseToBarTable);
  }

  /**
   * Get the next available table number for a tenant.
   * Finds the smallest positive integer not currently in use.
   */
  static async getNextAvailableNumber(tenantId: string, branchId?: string): Promise<number> {
    let query = supabase
      .from('bar_tables')
      .select('number')
      .eq('tenant_id', tenantId)
      .order('number', { ascending: true });

    if (branchId) {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching table numbers:', error);
      throw new Error(`Failed to fetch table numbers: ${error.message}`);
    }

    const usedNumbers = new Set((data || []).map((r: { number: number }) => r.number));
    let n = 1;
    while (usedNumbers.has(n)) n++;
    return n;
  }

  /**
   * Create a new table with tenant isolation.
   *
   * Primary path: calls the atomic `create_bar_table` RPC function
   * (server-side gap-detection, no race conditions).
   *
   * Fallback: if the RPC function hasn't been deployed yet, uses
   * INSERT + automatic retry on unique constraint violation.
   */
  static async createTable(
    tenantId: string, 
    table: Omit<BarTable, 'id'>,
    branchId?: string
  ): Promise<BarTable> {
    try {
      return await this.createTableViaRpc(tenantId, table, branchId);
    } catch (err) {
      const rpcErr = err as Record<string, unknown> | null;
      const code = rpcErr?.code ?? '';
      const message = typeof rpcErr?.message === 'string' ? rpcErr.message : '';
      // Graceful fallback if the RPC function isn't in the schema cache yet
      if (
        code === 'PGRST202' ||
        message.includes('Could not find the function')
      ) {
        return await this.createTableViaInsert(tenantId, table, branchId);
      }
      throw err;
    }
  }

  /**
   * Atomic table creation via database RPC function.
   * When table.number conflicts, the function raises a clean 23505 error.
   * When table.number is null/undefined, it auto-assigns the next gap.
   */
  private static async createTableViaRpc(
    tenantId: string,
    table: Omit<BarTable, 'id'>,
    branchId?: string
  ): Promise<BarTable> {
    const { data, error } = await supabase.rpc('create_bar_table', {
      p_tenant_id: tenantId,
      p_branch_id: branchId ?? null,
      p_number: table.number ?? null,
      p_label: table.label ?? null,
      p_seats: table.seats,
      p_status: table.status,
      p_zone: table.zone,
      p_x: table.x,
      p_y: table.y,
      p_width: table.width ?? null,
      p_height: table.height ?? null,
      p_rotation: table.rotation ?? 0,
      p_shape: table.shape,
    });

    if (error) {
      console.error('Error creating table:', error);
      throw new Error(`Failed to create table: ${error.message}`);
    }

    return this.mapDatabaseToBarTable(data as DatabaseTable);
  }

  /**
   * Fallback table creation via direct INSERT with retry on
   * unique constraint violation (for environments where the
   * atomic RPC function hasn't been deployed).
   */
  private static async createTableViaInsert(
    tenantId: string,
    table: Omit<BarTable, 'id'>,
    branchId?: string,
    maxRetries = 3
  ): Promise<BarTable> {
    const attempt = async (number: number, remainingRetries: number): Promise<BarTable> => {
      const { data, error } = await supabase
        .from('bar_tables')
        .insert({
          tenant_id: tenantId,
          branch_id: branchId,
          number,
          label: table.label,
          seats: table.seats,
          status: table.status,
          zone: table.zone,
          x: table.x,
          y: table.y,
          width: table.width,
          height: table.height,
          rotation: table.rotation,
          shape: table.shape,
        })
        .select()
        .single();

      if (!error) {
        return this.mapDatabaseToBarTable(data);
      }

      if (error.code === '23505' && remainingRetries > 0) {
        const nextNumber = await this.getNextAvailableNumber(tenantId, branchId);
        return attempt(nextNumber, remainingRetries - 1);
      }

      console.error('Error creating table:', error);
      throw new Error(`Failed to create table: ${error.message}`);
    };

    return attempt(table.number, maxRetries);
  }

  /**
   * Update a table with tenant validation
   */
  static async updateTable(
    tenantId: string,
    tableId: string,
    updates: Partial<BarTable>
  ): Promise<BarTable> {
    const { data, error } = await supabase
      .from('bar_tables')
      .update({
        number: updates.number,
        label: updates.label,
        seats: updates.seats,
        status: updates.status,
        zone: updates.zone,
        x: updates.x,
        y: updates.y,
        width: updates.width,
        height: updates.height,
        rotation: updates.rotation,
        shape: updates.shape,
      })
      .eq('id', tableId)
      .eq('tenant_id', tenantId) // Critical: tenant isolation
      .select()
      .single();

    if (error) {
      console.error('Error updating table:', error);
      throw new Error(`Failed to update table: ${error.message}`);
    }

    return this.mapDatabaseToBarTable(data);
  }

  /**
   * Delete a table with tenant validation
   */
  static async deleteTable(tenantId: string, tableId: string): Promise<void> {
    const { error } = await supabase
      .from('bar_tables')
      .delete()
      .eq('id', tableId)
      .eq('tenant_id', tenantId); // Critical: tenant isolation

    if (error) {
      console.error('Error deleting table:', error);
      throw new Error(`Failed to delete table: ${error.message}`);
    }
  }

  /**
   * Get a specific table by ID with tenant validation
   */
  static async getTable(tenantId: string, tableId: string): Promise<BarTable | null> {
    const { data, error } = await supabase
      .from('bar_tables')
      .select('*')
      .eq('id', tableId)
      .eq('tenant_id', tenantId) // Critical: tenant isolation
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Table not found
      }
      console.error('Error fetching table:', error);
      throw new Error(`Failed to fetch table: ${error.message}`);
    }

    return this.mapDatabaseToBarTable(data);
  }

  /**
   * Map database table to BarTable interface
   */
  static mapDatabaseToBarTable(dbTable: DatabaseTable): BarTable {
    return {
      id: dbTable.id,
      tenantId: dbTable.tenant_id,
      branchId: dbTable.branch_id,
      number: dbTable.number,
      label: dbTable.label,
      seats: dbTable.seats,
      status: dbTable.status,
      zone: dbTable.zone,
      x: dbTable.x,
      y: dbTable.y,
      width: dbTable.width,
      height: dbTable.height,
      rotation: dbTable.rotation || 0,
      shape: dbTable.shape,
    };
  }

  /**
   * Update table status with tenant validation
   */
  static async updateTableStatus(
    tenantId: string,
    tableId: string,
    status: TableStatus
  ): Promise<BarTable> {
    return this.updateTable(tenantId, tableId, { status });
  }

  /**
   * Subscribe to real-time table updates for a tenant.
   * @param channelSuffix Unique suffix per consumer so channels do not clobber each other.
   */
  static subscribeToTables(
    tenantId: string,
    onUpdate: (payload: any) => void,
    onError?: (error: any) => void,
    channelSuffix?: string,
    /** Called when the channel is ready (use for a quick reconcile after reconnect). */
    onSubscribed?: () => void
  ) {
    const subtopic = channelSuffix ? `tables-${tenantId}-${channelSuffix}` : `tables-${tenantId}`;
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
              table: 'bar_tables',
              filter: `tenant_id=eq.${tenantId}`,
            },
            onUpdate
          )
          .subscribe((status, err) => {
            if (status === 'SUBSCRIBED') {
              console.log('Subscribed to table updates:', subtopic);
              onSubscribed?.();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
              if (onError) onError(err ?? new Error(`tables realtime: ${status}`));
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