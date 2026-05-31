import { useCallback, useEffect, useState } from 'react';
import { TableTab, TableStatus, BarTable } from '@/types/bar';
import { TabsService } from '@/services/tabs';
import { toast } from 'sonner';
import { isSocketNormalClose } from '@/utils/supabase';

function walkInGuestId() {
  return `walkin-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useTableTabs(
  tenantId: string | undefined,
  setTableStatus: (tableId: string, status: TableStatus) => Promise<unknown>
) {
  const [openTabs, setOpenTabs] = useState<TableTab[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOpenTabs = useCallback(async () => {
    if (!tenantId) {
      setOpenTabs([]);
      setLoading(false);
      return;
    }
    try {
      const tabs = await TabsService.getOpenTabs(tenantId);
      setOpenTabs(tabs);
    } catch (err) {
      console.error('Error loading open tabs:', err);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    setLoading(true);
    void loadOpenTabs();
  }, [loadOpenTabs]);

  useEffect(() => {
    if (!tenantId) return;

    const unsubscribe = TabsService.subscribeToTabs(
      tenantId,
      () => {
        void loadOpenTabs();
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Tabs temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Tabs subscription error:', error);
        }
      },
      'tables-floor',
      () => {
        void loadOpenTabs();
      }
    );

    return unsubscribe;
  }, [tenantId, loadOpenTabs]);

  const getOpenTabsForTable = useCallback(
    (tableId: string) => openTabs.filter((t) => t.tableId === tableId),
    [openTabs]
  );

  const openWalkInTab = useCallback(
    async (table: BarTable, partySize = 1) => {
      if (!tenantId) {
        toast.error('No business selected');
        return;
      }
      try {
        const tab = await TabsService.createTab(
          tenantId,
          table.id,
          table.number,
          walkInGuestId(),
          partySize,
          'Walk-in'
        );
        if (table.status !== 'reserved') {
          await setTableStatus(table.id, 'occupied');
        }
        await loadOpenTabs();
        toast.success(`Walk-in tab T${tab.tableNumber}${tab.letter ? `·${tab.letter}` : ''} opened`);
        return tab;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to open tab';
        toast.error(msg);
        throw err;
      }
    },
    [tenantId, setTableStatus, loadOpenTabs]
  );

  const closeTab = useCallback(
    async (tabId: string, table?: BarTable) => {
      if (!tenantId) return;
      const tab = openTabs.find((t) => t.id === tabId);
      if (!tab) return;

      try {
        await TabsService.closeTab(tenantId, tabId);
        const refreshed = await TabsService.getOpenTabs(tenantId);
        setOpenTabs(refreshed);

        const remainingOnTable = refreshed.filter((t) => t.tableId === tab.tableId);
        if (remainingOnTable.length === 0) {
          await setTableStatus(tab.tableId, 'cleaning');
        }
        toast.success('Tab closed');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to close tab';
        toast.error(msg);
        throw err;
      }
    },
    [tenantId, openTabs, setTableStatus]
  );

  const closeAllTabsForTable = useCallback(
    async (table: BarTable) => {
      if (!tenantId) return;
      const onTable = getOpenTabsForTable(table.id);
      if (onTable.length === 0) return;

      try {
        await Promise.all(onTable.map((t) => TabsService.closeTab(tenantId, t.id)));
        await loadOpenTabs();
        await setTableStatus(table.id, 'cleaning');
        toast.success(`All tabs closed — Table ${table.number} marked for cleaning`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to close tabs';
        toast.error(msg);
        throw err;
      }
    },
    [tenantId, getOpenTabsForTable, loadOpenTabs, setTableStatus]
  );

  const moveTab = useCallback(
    async (tabId: string, newTableId: string, tables: BarTable[]) => {
      if (!tenantId) return;
      const tab = openTabs.find((t) => t.id === tabId);
      const dest = tables.find((t) => t.id === newTableId);
      if (!tab || !dest) return;

      const oldTableId = tab.tableId;
      try {
        await TabsService.moveTabToTable(tenantId, tabId, newTableId, dest.number);
        const refreshed = await TabsService.getOpenTabs(tenantId);
        setOpenTabs(refreshed);

        if (dest.status !== 'reserved') {
          await setTableStatus(newTableId, 'occupied');
        }

        const remainingOnOld = refreshed.filter(
          (t) => t.tableId === oldTableId && t.id !== tabId
        );
        if (remainingOnOld.length === 0) {
          const oldTable = tables.find((t) => t.id === oldTableId);
          if (oldTable?.status === 'occupied') {
            await setTableStatus(oldTableId, 'available');
          }
        }

        toast.success(`Moved to Table ${dest.number}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to move tab';
        toast.error(msg);
        throw err;
      }
    },
    [tenantId, openTabs, setTableStatus]
  );

  const mergeTabs = useCallback(
    async (sourceTabId: string, targetTabId: string) => {
      if (!tenantId) return;
      try {
        await TabsService.mergeTabs(tenantId, sourceTabId, targetTabId);
        await loadOpenTabs();
        toast.success('Tabs merged');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to merge tabs';
        toast.error(msg);
        throw err;
      }
    },
    [tenantId, loadOpenTabs]
  );

  return {
    openTabs,
    tabsLoading: loading,
    getOpenTabsForTable,
    openWalkInTab,
    closeTab,
    closeAllTabsForTable,
    moveTab,
    mergeTabs,
    refreshTabs: loadOpenTabs,
  };
}
