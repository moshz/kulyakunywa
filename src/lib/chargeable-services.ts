import type { Order, OrderItem } from '@/types/bar';
import type { ServiceRequest } from '@/services/service-requests';

export const SERVICE_CHARGE_DRINK_PREFIX = 'svc-charge';

export function serviceRequestMarker(serviceRequestId: string): string {
  return `sr:${serviceRequestId}`;
}

export function buildWaterChargeItems(
  serviceRequestId: string,
  unitPrice: number,
  quantity: number,
  label: string
): OrderItem[] {
  const qty = Math.max(1, quantity);
  const price = Math.max(0, unitPrice);
  return [
    {
      drinkId: `${SERVICE_CHARGE_DRINK_PREFIX}-water`,
      name: label.trim() || 'Bottled water',
      price,
      quantity: qty,
      category: 'Extras',
      notes: serviceRequestMarker(serviceRequestId),
    },
  ];
}

export function orderHasServiceRequestLink(order: Order, serviceRequestId: string): boolean {
  const marker = serviceRequestMarker(serviceRequestId);
  return order.items.some((item) => item.notes?.includes(marker));
}

export function buildRoomChargeItems(
  pricePerNight: number,
  numberOfDays: number,
  roomNumber: string
): OrderItem[] {
  const total = pricePerNight * numberOfDays;
  return [
    {
      drinkId: `${SERVICE_CHARGE_DRINK_PREFIX}-room`,
      name: `Room ${roomNumber} — ${numberOfDays} night${numberOfDays !== 1 ? 's' : ''}`,
      price: total,
      quantity: 1,
      category: 'Room',
      notes: 'Room accommodation',
    },
  ];
}

export function isServiceChargeItem(item: OrderItem): boolean {
  return item.drinkId.startsWith(SERVICE_CHARGE_DRINK_PREFIX);
}

/** Revenue from charged requests not already represented on a tab order line. */
export function unbilledChargeRevenue(
  serviceRequests: ServiceRequest[],
  orders: Order[],
  range: { start: Date; end: Date }
): {
  total: number;
  waterQuantity: number;
  waterRevenue: number;
  byTab: Map<string, number>;
} {
  const byTab = new Map<string, number>();
  let total = 0;
  let waterQuantity = 0;
  let waterRevenue = 0;

  for (const req of serviceRequests) {
    const amount = req.chargedAmount ?? 0;
    if (amount <= 0) continue;

    const created = new Date(req.createdAt);
    if (created < range.start || created > range.end) continue;

    if (orders.some((o) => orderHasServiceRequestLink(o, req.id))) continue;

    total += amount;
    byTab.set(req.tabId, (byTab.get(req.tabId) ?? 0) + amount);

    if (req.type === 'water') {
      waterRevenue += amount;
      const match = req.note?.match(/(\d+)\s+bottle/i);
      waterQuantity += match ? Math.max(1, parseInt(match[1], 10)) : 1;
    }
  }

  return { total, waterQuantity, waterRevenue, byTab };
}

export function parseWaterQuantityFromNote(note?: string): number {
  if (!note) return 1;
  const match = note.match(/(\d+)\s+bottle/i);
  return match ? Math.max(1, parseInt(match[1], 10)) : 1;
}
