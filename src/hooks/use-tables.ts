import { useState, useEffect, useCallback, useRef } from 'react';
import { BarTable, TableStatus } from '@/types/bar';
import { TablesService } from '@/services/tables';
import { useTenant } from '@/context/TenantContext';
import { useBranch } from '@/context/BranchContext';
import { useVisibleInterval } from '@/hooks/use-visible-interval';
import { toast } from 'sonner';
import { isSocketNormalClose } from '@/utils/supabase';

export function useTables(branchId?: string) {
  const { currentTenant } = useTenant();
  const { currentBranch } = useBranch();
  const resolvedBranchId = branchId ?? currentBranch?.id;
  const [tables, setTables] = useState<BarTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const tenantId = currentTenant?.id;

  // Load tables from database
  const loadTables = useCallback(async (opts?: { silent?: boolean }) => {
    if (!tenantId) {
      setTables([]);
      setLoading(false);
      return;
    }

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);
      const fetchedTables = await TablesService.getTables(tenantId, resolvedBranchId);
      setTables(fetchedTables);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load tables';
      setError(errorMessage);
      console.error('Error loading tables:', err);
      if (!opts?.silent) {
        toast.error(errorMessage);
      }
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [tenantId, resolvedBranchId]);

  const loadTablesRef = useRef(loadTables);
  loadTablesRef.current = loadTables;

  // Set up real-time subscription for tables
  useEffect(() => {
    if (!tenantId) return;

    loadTables();

    const unsubscribe = TablesService.subscribeToTables(
      tenantId,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = TablesService.parseTablesRealtimePayload(payload);
          
          switch (eventType) {
            case 'INSERT':
              if (newRecord) {
                const newTable = TablesService.mapDatabaseToBarTable(newRecord as any);
                setTables((prev) => {
                  // Check if table already exists to avoid duplicates
                  if (prev.some((t) => t.id === newTable.id)) return prev;
                  return [...prev, newTable].sort((a, b) => a.number - b.number);
                });
                toast.success(`Table ${newTable.number} added`);
              }
              break;

            case 'UPDATE':
              if (newRecord) {
                const updatedTable = TablesService.mapDatabaseToBarTable(newRecord as any);
                setTables((prev) => {
                  const existingTable = prev.find((t) => t.id === updatedTable.id);
                  if (
                    existingTable &&
                    JSON.stringify(existingTable) === JSON.stringify(updatedTable)
                  ) {
                    // No actual changes, skip update
                    return prev;
                  }
                  
                  return prev.map((table) => 
                    table.id === updatedTable.id ? updatedTable : table
                  ).sort((a, b) => a.number - b.number);
                });
                
                // Show toast for status changes only
                const oldStatus = (oldRecord as { status?: string } | null)?.status;
                const newStatus = (newRecord as { status?: string }).status;
                if (oldRecord && oldStatus !== newStatus) {
                  const statusMessages = {
                    available: '✅ Table is now available',
                    occupied: '🔴 Table is now occupied',
                    reserved: '🟡 Table is now reserved',
                    cleaning: '🧹 Table is being cleaned',
                  };
                  const message = statusMessages[newStatus as keyof typeof statusMessages];
                  if (message) {
                    toast.info(`Table ${updatedTable.number}: ${message}`, {
                      duration: 3000,
                    });
                  }
                }
              }
              break;

            case 'DELETE':
              if (oldRecord) {
                const tableId = (oldRecord as { id?: string }).id;
                const tableNumber = (oldRecord as { number?: number }).number;
                if (tableId) {
                  setTables((prev) => prev.filter((t) => t.id !== tableId));
                  toast.info(`Table ${tableNumber || 'Unknown'} removed`);
                }
              }
              break;
          }
        } catch (err) {
          console.error('Tables realtime handler error:', err);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Table updates temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Table updates realtime error:', error);
          setError('Lost connection to table updates. Tables may not update automatically.');
        }
      },
      `staff-${resolvedBranchId || 'main'}`,
      () => {
        setError(null);
        void loadTablesRef.current({ silent: true });
      }
    );

    return unsubscribe;
  }, [tenantId, resolvedBranchId, loadTables]);

  // Periodic refresh to ensure data consistency
  useVisibleInterval(
    () => {
      void loadTablesRef.current({ silent: true });
    },
    10000, // 10 seconds
    !!tenantId
  );

  // Add table
  const addTable = useCallback(async (tableData: Omit<BarTable, 'id'>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      const newTable = await TablesService.createTable(tenantId, tableData, resolvedBranchId);
      // Optimistic update - the real-time subscription will handle the actual update
      setTables(prev => {
        if (prev.some(t => t.id === newTable.id)) return prev;
        return [...prev, newTable].sort((a, b) => a.number - b.number);
      });
      toast.success(`Table ${newTable.number} created successfully`);
      return newTable;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create table';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, resolvedBranchId]);

  // Update table
  const updateTable = useCallback(async (tableId: string, updates: Partial<BarTable>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    // Optimistic update
    const originalTable = tables.find(t => t.id === tableId);
    if (originalTable) {
      const optimisticTable = { ...originalTable, ...updates };
      setTables(prev => prev.map(table => 
        table.id === tableId ? optimisticTable : table
      ));
    }

    try {
      const updatedTable = await TablesService.updateTable(tenantId, tableId, updates);
      // The real-time subscription will handle the final update
      return updatedTable;
    } catch (err) {
      // Revert optimistic update on error
      if (originalTable) {
        setTables(prev => prev.map(table => 
          table.id === tableId ? originalTable : table
        ));
      }
      const errorMessage = err instanceof Error ? err.message : 'Failed to update table';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, tables]);

  // Set table status
  const setTableStatus = useCallback(async (tableId: string, status: TableStatus) => {
    return updateTable(tableId, { status });
  }, [updateTable]);

  // Remove table
  const removeTable = useCallback(async (tableId: string) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    // Optimistic update
    const originalTables = tables;
    const tableToRemove = tables.find(t => t.id === tableId);
    setTables(prev => prev.filter(table => table.id !== tableId));

    try {
      await TablesService.deleteTable(tenantId, tableId);
      toast.success(`Table ${tableToRemove?.number || 'Unknown'} removed successfully`);
    } catch (err) {
      // Revert optimistic update on error
      setTables(originalTables);
      const errorMessage = err instanceof Error ? err.message : 'Failed to remove table';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, tables]);

  // Get table by ID
  const getTable = useCallback((tableId: string) => {
    return tables.find(table => table.id === tableId);
  }, [tables]);

  return {
    tables,
    loading,
    error,
    addTable,
    updateTable,
    setTableStatus,
    removeTable,
    getTable,
    refreshTables: loadTables,
  };
}