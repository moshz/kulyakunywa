import type { Order } from '@/types/bar';
import { OrdersService } from '@/services/orders';
import { buildWaterChargeItems, buildRoomChargeItems } from '@/lib/chargeable-services';

export interface WaterChargeInput {
  tenantId: string;
  tabId: string;
  tableId?: string;
  tableNumber?: number;
  roomId?: string;
  roomNumber?: string;
  serviceRequestId: string;
  unitPrice: number;
  quantity: number;
  label: string;
  customerName?: string;
}

export interface RoomChargeInput {
  tenantId: string;
  tabId: string;
  roomId: string;
  roomNumber: string;
  pricePerNight: number;
  numberOfDays: number;
  customerName?: string;
}

/**
 * Records the room accommodation charge (price per night × number of days) as a served order line
 * so it appears on the tab, bill, and reports alongside drink orders.
 */
export async function recordRoomChargeOnTab(input: RoomChargeInput): Promise<Order | null> {
  const { pricePerNight, numberOfDays } = input;
  if (pricePerNight <= 0 || numberOfDays <= 0) return null;

  const items = buildRoomChargeItems(pricePerNight, numberOfDays, input.roomNumber);

  return OrdersService.createOrder(
    input.tenantId,
    input.tabId,
    { roomId: input.roomId, roomNumber: input.roomNumber },
    items,
    input.customerName,
    undefined,
    'served'
  );
}

/**
 * Records a chargeable water request as a served order line so tabs, bills, and reports stay in sync.
 */
export async function recordWaterChargeOnTab(input: WaterChargeInput): Promise<Order | null> {
  const { unitPrice, quantity } = input;
  if (unitPrice <= 0 || quantity <= 0) return null;

  const items = buildWaterChargeItems(
    input.serviceRequestId,
    unitPrice,
    quantity,
    input.label
  );

  const location = input.roomId
    ? { roomId: input.roomId, roomNumber: input.roomNumber ?? input.roomId }
    : { tableId: input.tableId ?? '', tableNumber: input.tableNumber ?? 0 };

  return OrdersService.createOrder(
    input.tenantId,
    input.tabId,
    location,
    items,
    input.customerName,
    undefined,
    'served'
  );
}
