import { useState, useEffect, useCallback, useRef } from 'react';
import { Order, OrderItem } from '@/types/bar';
import { OrdersService } from '@/services/orders';
import { TabsService } from '@/services/tabs';
import { CustomerService } from '@/services/customer';
import { toast } from 'sonner';
import { useVisibleInterval } from '@/hooks/use-visible-interval';
import { isSocketNormalClose } from '@/utils/supabase';

interface UseCustomerOrdersOptions {
  tenantId: string;
  tableId: string;
  roomId?: string;
  roomNumber?: string;
  /** Display table number from floor plan (required for DB `tabs.table_number`). Prefer passing from loaded `BarTable`. */
  tableNumber?: number | null;
  guestId: string;
  /** When set, only orders for this tab are shown (customer's own session). */
  activeTabId?: string;
  enabled?: boolean;
}

interface UseCustomerOrdersReturn {
  orders: Order[];
  loading: boolean;
  error: string | null;
  
  // Order operations
  placeOrder: (
    items: OrderItem[],
    customerName?: string
  ) => Promise<Order | null>;
  
  refreshOrders: () => Promise<void>;
}

export function useCustomerOrders({ 
  tenantId, 
  tableId,
  roomId,
  roomNumber,
  tableNumber: tableNumberProp,
  guestId,
  activeTabId,
  enabled = true 
}: UseCustomerOrdersOptions): UseCustomerOrdersReturn {
  const seatId = roomId || tableId;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const ordersRef = useRef<Order[]>([]);

  // Load initial orders for this guest/table
  const loadOrders = useCallback(async (opts?: { silent?: boolean }) => {
    if (!enabled || !tenantId || !seatId || !guestId) return;

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);

      let guestOrders: Order[] = [];

      try {
        guestOrders = await OrdersService.getOrdersForGuest(tenantId, guestId);
      } catch (guestError) {
        console.warn('Guest-order lookup failed, falling back to seat lookup:', guestError);
        guestOrders = roomId
          ? await OrdersService.getOrdersForRoom(tenantId, roomId)
          : await OrdersService.getOrdersForTable(tenantId, tableId);
      }

      if (activeTabId) {
        guestOrders = guestOrders.filter((order) => order.tabId === activeTabId);
      } else {
        const openTab = await TabsService.findOpenTabForGuest(tenantId, guestId);
        if (openTab) {
          guestOrders = guestOrders.filter((order) => order.tabId === openTab.id);
        }
      }

      guestOrders = guestOrders.filter((order) =>
        roomId
          ? order.roomId === roomId
          : order.tableId === tableId || (!order.tableId && order.roomId === undefined)
      );

      ordersRef.current = guestOrders;
      setOrders((prev) => OrdersService.mergeRemoteOrdersWithEphemeralLocal(guestOrders, prev));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load orders';
      setError(errorMessage);
      console.error('Error loading customer orders:', err);
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [tenantId, tableId, roomId, guestId, activeTabId, enabled]);

  const loadOrdersRef = useRef(loadOrders);
  loadOrdersRef.current = loadOrders;

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  // Set up real-time subscription for this specific table or room
  useEffect(() => {
    if (!enabled || !tenantId || !seatId) return;

    loadOrders();

    const isRoom = !!roomId;
    const seatFilterId = roomId || tableId;

    const unsubscribe = OrdersService.subscribeToOrders(
      tenantId,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = OrdersService.parseOrdersRealtimePayload(payload);
          const newTid = OrdersService.realtimeOrderTableId(newRecord);
          const oldTid = OrdersService.realtimeOrderTableId(oldRecord);
          const newRid = OrdersService.realtimeOrderRoomId(newRecord);
          const oldRid = OrdersService.realtimeOrderRoomId(oldRecord);

          const touchesOurSeat = isRoom
            ? newRid === roomId || oldRid === roomId
            : newTid === tableId || oldTid === tableId;
          if (!touchesOurSeat) return;

          switch (eventType) {
            case 'INSERT': {
              const matchesSeat = isRoom ? newRid === roomId : newTid === tableId;
              const matchesTab = activeTabId ? newRecord?.tab_id === activeTabId : true;
              if (matchesSeat && matchesTab && newRecord) {
                const newOrder = OrdersService.transformDatabaseOrder(newRecord);
                setOrders((prev) => {
                  if (prev.some((o) => o.id === newOrder.id)) return prev;
                  return [newOrder, ...prev];
                });
              }
              break;
            }

            case 'UPDATE':
              if (newRecord) {
                const updatedOrder = OrdersService.transformDatabaseOrder(newRecord);
                const nTid = OrdersService.realtimeOrderTableId(newRecord);
                const oTid = OrdersService.realtimeOrderTableId(oldRecord);
                const nRid = OrdersService.realtimeOrderRoomId(newRecord);
                const oRid = OrdersService.realtimeOrderRoomId(oldRecord);

                const currentlyBelongs = (isRoom ? nRid === roomId : nTid === tableId) && (activeTabId ? newRecord?.tab_id === activeTabId : true);
                const previouslyBelonged = (isRoom ? oRid === roomId : oTid === tableId) && (activeTabId ? oldRecord?.tab_id === activeTabId : true);

                if (currentlyBelongs) {
                  setOrders((prev) => {
                    const existingOrder = prev.find((o) => o.id === updatedOrder.id);
                    if (
                      existingOrder &&
                      existingOrder.status === updatedOrder.status &&
                      existingOrder.updatedAt === updatedOrder.updatedAt
                    ) {
                      return prev;
                    }
                    const idx = prev.findIndex((o) => o.id === updatedOrder.id);
                    if (idx >= 0) {
                      return prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
                    }
                    return [updatedOrder, ...prev];
                  });

                  const oldStatus = (oldRecord as { status?: string } | null)?.status;
                  const newStatus = (newRecord as { status?: string }).status;
                  if (oldRecord && oldStatus !== newStatus) {
                    const statusMessages = {
                      preparing: '👨‍🍳 Your order is being prepared!',
                      served: '✅ Your order is ready!',
                      cancelled: '❌ Your order was cancelled',
                    };
                    const message = statusMessages[newStatus as keyof typeof statusMessages];
                    if (message) {
                      toast.info(message, {
                        description: `${updatedOrder.items.length} item${updatedOrder.items.length !== 1 ? 's' : ''}`,
                        duration: 5000,
                      });
                    }
                  }
                } else if (previouslyBelonged && !currentlyBelongs) {
                  setOrders((prev) => prev.filter((o) => o.id !== updatedOrder.id));
                }
              }
              break;

            case 'DELETE':
              if (oldRecord) {
                const deletedBelonged = isRoom ? oldRid === roomId : oldTid === tableId;
                if (deletedBelonged) {
                  const id = (oldRecord as { id?: string }).id;
                  if (id) setOrders((prev) => prev.filter((o) => o.id !== id));
                }
              }
              break;
          }
        } catch (err) {
          console.error('Customer orders realtime handler error:', err);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Order updates temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Order updates realtime error:', error);
          setError('Lost connection to order updates. Your orders may not update automatically.');
        }
      },
      `customer-${seatId}`,
      () => {
        setError(null);
        void loadOrdersRef.current({ silent: true });
      }
    );

    return unsubscribe;
  }, [tenantId, seatId, tableId, roomId, enabled, loadOrders]);

  useVisibleInterval(
    () => {
      void loadOrdersRef.current({ silent: true });
    },
    4000,
    enabled && !!tenantId && !!seatId && !!guestId
  );

  // Place a new order for this customer
  const placeOrder = useCallback(async (
    items: OrderItem[],
    customerName?: string
  ): Promise<Order | null> => {
    try {
      // Find or create a tab for this guest/table
      let tab = await TabsService.findOpenTabForGuest(tenantId, guestId);
      
      if (!tab) {
        if (roomId && roomNumber) {
          const existingTabs = await TabsService.getOpenTabsForRoom(tenantId, roomId);
          if (existingTabs.length > 0) {
            await TabsService.addGuestToTab(tenantId, existingTabs[0].id, guestId);
            tab = existingTabs[0];
          } else {
            tab = await TabsService.createRoomTab(
              tenantId,
              roomId,
              roomNumber,
              guestId,
              undefined,
              customerName
            );
            const { RoomsService } = await import('@/services/rooms');
            await RoomsService.updateRoomStatus(tenantId, roomId, 'occupied').catch(() => undefined);
          }
        } else {
          const existingTabs = await TabsService.getOpenTabsForTable(tenantId, tableId);
          if (existingTabs.length > 0) {
            await TabsService.addGuestToTab(tenantId, existingTabs[0].id, guestId);
            tab = existingTabs[0];
          } else {
            let tableNumber = tableNumberProp != null && Number.isFinite(tableNumberProp) ? Number(tableNumberProp) : NaN;
            if (!Number.isFinite(tableNumber) || tableNumber < 1) {
              const row = await CustomerService.getTableForCustomer(tenantId, tableId);
              tableNumber = row?.number != null && Number.isFinite(row.number) ? row.number : NaN;
            }
            if (!Number.isFinite(tableNumber) || tableNumber < 1) {
              throw new Error(
                'Could not determine this table’s number. Please refresh the page or scan the table QR code again.'
              );
            }
            tab = await TabsService.createTab(
              tenantId,
              tableId,
              tableNumber,
              guestId,
              undefined,
              customerName
            );
            const { TablesService } = await import('@/services/tables');
            await TablesService.updateTableStatus(tenantId, tableId, 'occupied').catch(() => undefined);
          }
        }
      }
      
      // Create the order
      const order = await OrdersService.createOrder(
        tenantId,
        tab.id,
        {
          tableId: tab.tableId ?? tableId,
          tableNumber: tab.tableNumber,
          roomId: tab.roomId,
          roomNumber: tab.roomNumber,
        },
        items,
        customerName
      );

      // Update tab activity
      await TabsService.updateTabActivity(tenantId, tab.id);

      setOrders((prev) => {
        if (prev.some((o) => o.id === order.id)) return prev;
        return OrdersService.mergeRemoteOrdersWithEphemeralLocal([order, ...prev], prev);
      });

      return order;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to place order';
      setError(errorMessage);
      console.error('Error placing customer order:', err);
      toast.error(errorMessage);
      return null;
    }
  }, [tenantId, tableId, tableNumberProp, roomId, roomNumber, guestId]);

  // Refresh orders manually
  const refreshOrders = useCallback(async (): Promise<void> => {
    await loadOrders();
  }, [loadOrders]);

  return {
    orders,
    loading,
    error,
    placeOrder,
    refreshOrders,
  };
}