import { TabsService } from '@/services/tabs';
import { RoomsService } from '@/services/rooms';

/** Find or create an open tab for a guest at a table or hotel room. */
export async function ensureGuestTabForSeat(params: {
  tenantId: string;
  guestId: string;
  tableId?: string;
  tableNumber?: number;
  roomId?: string;
  roomNumber?: string;
}): Promise<string | undefined> {
  const { tenantId, guestId, tableId, tableNumber, roomId, roomNumber } = params;

  const existingTab = await TabsService.findOpenTabForGuest(tenantId, guestId);
  if (existingTab) return existingTab.id;

  if (roomId && roomNumber) {
    const openOnRoom = await TabsService.getOpenTabsForRoom(tenantId, roomId);
    if (openOnRoom.length > 0) {
      await TabsService.addGuestToTab(tenantId, openOnRoom[0].id, guestId);
      return openOnRoom[0].id;
    }
    const tab = await TabsService.createRoomTab(
      tenantId,
      roomId,
      roomNumber,
      guestId,
      1
    );
    await RoomsService.updateRoomStatus(tenantId, roomId, 'occupied').catch(() => undefined);
    return tab.id;
  }

  if (tableId && tableNumber != null) {
    const openOnTable = await TabsService.getOpenTabsForTable(tenantId, tableId);
    if (openOnTable.length > 0) {
      await TabsService.addGuestToTab(tenantId, openOnTable[0].id, guestId);
      return openOnTable[0].id;
    }
    const tab = await TabsService.createTab(tenantId, tableId, tableNumber, guestId, 1);
    const { TablesService } = await import('@/services/tables');
    await TablesService.updateTableStatus(tenantId, tableId, 'occupied').catch(() => undefined);
    return tab.id;
  }

  return undefined;
}
