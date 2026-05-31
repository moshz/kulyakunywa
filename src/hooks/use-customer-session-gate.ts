import { useCallback, useEffect, useState } from "react";
import { TableTab } from "@/types/bar";
import { TabsService } from "@/services/tabs";
import { RoomsService } from "@/services/rooms";
import { TablesService } from "@/services/tables";
import { writeCustomerSession } from "@/lib/customer-session";

export type CustomerSessionGatePhase =
  | "checking"
  | "start_tab"
  | "resume_same_table"
  | "welcome_back"
  | "ready";

export interface CustomerSessionGateState {
  phase: CustomerSessionGatePhase;
  existingTab: TableTab | null;
  activeTab: TableTab | null;
}

interface UseCustomerSessionGateOptions {
  tenantId: string | undefined;
  tableId?: string;
  roomId?: string;
  roomNumber?: string;
  guestId: string;
  enabled: boolean;
}

export function useCustomerSessionGate({
  tenantId,
  tableId,
  roomId,
  roomNumber,
  guestId,
  enabled,
}: UseCustomerSessionGateOptions) {
  const isRoom = Boolean(roomId);
  const seatId = isRoom ? roomId : tableId;

  const [state, setState] = useState<CustomerSessionGateState>({
    phase: "checking",
    existingTab: null,
    activeTab: null,
  });
  const [busy, setBusy] = useState(false);

  const resolveReady = useCallback(
    (tab: TableTab) => {
      if (tenantId && guestId) {
        writeCustomerSession({
          tenantId,
          guestId,
          tableId: tab.tableId ?? tableId ?? "",
          roomId: tab.roomId ?? roomId,
          tabId: tab.id,
          updatedAt: new Date().toISOString(),
        });
      }
      setState({ phase: "ready", existingTab: null, activeTab: tab });
    },
    [tenantId, guestId, tableId, roomId]
  );

  const tabMatchesSeat = useCallback(
    (tab: TableTab) => {
      if (isRoom) return tab.roomId === roomId;
      return tab.tableId === tableId;
    },
    [isRoom, roomId, tableId]
  );

  const checkSession = useCallback(async () => {
    if (!enabled || !tenantId || !seatId || !guestId) return;

    setState((s) => ({ ...s, phase: "checking" }));

    try {
      const existing = await TabsService.findOpenTabForGuest(tenantId, guestId);

      if (!existing) {
        setState({ phase: "start_tab", existingTab: null, activeTab: null });
        return;
      }

      if (tabMatchesSeat(existing)) {
        setState({
          phase: "resume_same_table",
          existingTab: existing,
          activeTab: null,
        });
        return;
      }

      setState({
        phase: "welcome_back",
        existingTab: existing,
        activeTab: null,
      });
    } catch (err) {
      console.error("Session gate check failed:", err);
      setState({ phase: "start_tab", existingTab: null, activeTab: null });
    }
  }, [enabled, tenantId, seatId, guestId, tabMatchesSeat]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const startNewTab = useCallback(
    async (partySize: number, tableNumber: number) => {
      if (!tenantId || !guestId) return null;
      setBusy(true);
      try {
        let tab: TableTab;
        if (isRoom && roomId && roomNumber) {
          tab = await TabsService.createRoomTab(
            tenantId,
            roomId,
            roomNumber,
            guestId,
            partySize
          );
          await RoomsService.updateRoomStatus(tenantId, roomId, "occupied").catch(
            () => undefined
          );
        } else if (tableId) {
          tab = await TabsService.createTab(
            tenantId,
            tableId,
            tableNumber,
            guestId,
            partySize
          );
          await TablesService.updateTableStatus(tenantId, tableId, "occupied").catch(
            () => undefined
          );
        } else {
          return null;
        }
        resolveReady(tab);
        return tab;
      } finally {
        setBusy(false);
      }
    },
    [tenantId, tableId, roomId, roomNumber, guestId, isRoom, resolveReady]
  );

  const continueExistingTab = useCallback(
    (tab: TableTab) => {
      resolveReady(tab);
    },
    [resolveReady]
  );

  const startFreshOnCurrentTable = useCallback(
    async (partySize: number, tableNumber: number, tabToLeave: TableTab | null) => {
      if (!tenantId || !guestId) return null;
      setBusy(true);
      try {
        if (tabToLeave) {
          await TabsService.removeGuestFromTab(tenantId, tabToLeave.id, guestId);
        }
        return await startNewTab(partySize, tableNumber);
      } finally {
        setBusy(false);
      }
    },
    [tenantId, guestId, startNewTab]
  );

  return {
    ...state,
    busy,
    startNewTab,
    continueExistingTab,
    startFreshOnCurrentTable,
    recheckSession: checkSession,
  };
}
