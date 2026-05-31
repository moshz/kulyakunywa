import { useMemo } from 'react';
import { useBar } from '@/context/BarContext';

/**
 * Live kitchen-queue counts for sidebar badges and alerts.
 * Uses order status directly so the badge updates as soon as Realtime/poll refreshes orders.
 */
export function useKitchenQueueCounts() {
  const { orders, serviceRequests } = useBar();

  const newOrderCount = useMemo(
    () => orders.filter((o) => o.status === 'new').length,
    [orders]
  );

  const preparingCount = useMemo(
    () => orders.filter((o) => o.status === 'preparing').length,
    [orders]
  );

  const pendingServiceCount = useMemo(
    () => serviceRequests.filter((r) => !r.resolved).length,
    [serviceRequests]
  );

  /** Badge on Live Orders: new tickets staff must act on + unresolved service calls */
  const liveOrdersBadge = newOrderCount + pendingServiceCount;

  return {
    newOrderCount,
    preparingCount,
    pendingServiceCount,
    liveOrdersBadge,
  };
}
