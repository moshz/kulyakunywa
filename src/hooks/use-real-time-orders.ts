import { useState, useEffect, useCallback, useRef } from 'react';
import { Order, OrderItem, OrderStatus, TableTab } from '@/types/bar';
import { OrdersService } from '@/services/orders';
import { TabsService } from '@/services/tabs';
import { toast } from 'sonner';
import { useVisibleInterval } from '@/hooks/use-visible-interval';
import { isSocketNormalClose } from '@/utils/supabase';

interface UseRealTimeOrdersOptions {
  tenantId: string;
  enabled?: boolean;
}

interface UseRealTimeOrdersReturn {
  orders: Order[];
  loading: boolean;
  error: string | null;
  
  // Order operations
  placeOrder: (
    tableId: string,
    tableNumber: number,
    items: OrderItem[],
    customerName?: string,
    guestId?: string
  ) => Promise<Order | null>;
  
  updateOrderStatus: (orderId: string, status: OrderStatus, servedBy?: string) => Promise<void>;
  
  // Tab operations
  findOrCreateTab: (
    tableId: string,
    tableNumber: number,
    guestId: string,
    partySize?: number,
    customerName?: string
  ) => Promise<TableTab>;
  
  getOrdersForGuest: (guestId: string) => Order[];
  refreshOrders: () => Promise<void>;
}

export function useRealTimeOrders({ 
  tenantId, 
  enabled = true 
}: UseRealTimeOrdersOptions): UseRealTimeOrdersReturn {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load initial orders
  const loadOrders = useCallback(async (opts?: { silent?: boolean }) => {
    if (!enabled || !tenantId) return;

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);
      const fetchedOrders = await OrdersService.getOrders(tenantId);
      setOrders(fetchedOrders);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load orders';
      setError(errorMessage);
      console.error('Error loading orders:', err);
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [tenantId, enabled]);

  const loadOrdersRef = useRef(loadOrders);
  loadOrdersRef.current = loadOrders;

  // Set up real-time subscription
  useEffect(() => {
    if (!enabled || !tenantId) return;

    loadOrders();

    const unsubscribe = OrdersService.subscribeToOrders(
      tenantId,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = OrdersService.parseOrdersRealtimePayload(payload);

          switch (eventType) {
            case 'INSERT':
              if (newRecord) {
                const newOrder = OrdersService.transformDatabaseOrder(newRecord);
                setOrders((prev) => {
                  if (prev.some((o) => o.id === newOrder.id)) return prev;
                  return [newOrder, ...prev];
                });
                // New-order staff toast comes from useNewOrderAlerts (BarContext orders stream).
              }
              break;

            case 'UPDATE':
              if (newRecord) {
                const updatedOrder = OrdersService.transformDatabaseOrder(newRecord);
                setOrders((prev) => {
                  const existingOrder = prev.find((o) => o.id === updatedOrder.id);

                  if (
                    existingOrder &&
                    existingOrder.status === updatedOrder.status &&
                    existingOrder.updatedAt === updatedOrder.updatedAt
                  ) {
                    return prev;
                  }

                  return prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o));
                });

                const oldStatus = (oldRecord as { status?: string } | null)?.status;
                const newStatus = (newRecord as { status?: string }).status;
                if (oldRecord && oldStatus !== newStatus) {
                  const statusMessages = {
                    preparing: 'Order is being prepared',
                    served: 'Order has been served',
                    cancelled: 'Order was cancelled',
                  };

                  const message = statusMessages[newStatus as keyof typeof statusMessages];
                  if (message) {
                    setTimeout(() => {
                      toast.info(`Table ${updatedOrder.tableNumber}: ${message}`);
                    }, 100);
                  }
                }
              }
              break;

            case 'DELETE':
              if (oldRecord) {
                const id = (oldRecord as { id?: string }).id;
                if (id) setOrders((prev) => prev.filter((o) => o.id !== id));
              }
              break;
          }
        } catch (err) {
          console.error('Staff orders realtime handler error:', err);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Order updates temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Order updates realtime error:', error);
          setError('Lost connection to order updates. Please refresh.');
        }
      },
      'staff',
      () => {
        setError(null);
        void loadOrdersRef.current({ silent: true });
      }
    );

    return unsubscribe;
  }, [tenantId, enabled, loadOrders]);

  useVisibleInterval(
    () => {
      void loadOrdersRef.current({ silent: true });
    },
    4000,
    enabled && !!tenantId
  );

  // Place a new order
  const placeOrder = useCallback(async (
    tableId: string,
    tableNumber: number,
    items: OrderItem[],
    customerName?: string,
    guestId?: string
  ): Promise<Order | null> => {
    try {
      // Find or create a tab for this guest/table
      const tab = await findOrCreateTab(tableId, tableNumber, guestId || `guest_${Date.now()}`, undefined, customerName);
      
      // Create the order
      const order = await OrdersService.createOrder(
        tenantId,
        tab.id,
        { tableId, tableNumber },
        items,
        customerName
      );

      // Update tab activity
      await TabsService.updateTabActivity(tenantId, tab.id);

      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));

      return order;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to place order';
      setError(errorMessage);
      console.error('Error placing order:', err);
      toast.error(errorMessage);
      return null;
    }
  }, [tenantId]);

  // Update order status with optimistic updates
  const updateOrderStatus = useCallback(async (
    orderId: string, 
    status: OrderStatus, 
    servedBy?: string
  ): Promise<void> => {
    // Optimistic update - update UI immediately
    const previousOrders = [...orders];
    setOrders(prev => prev.map(order => 
      order.id === orderId 
        ? { 
            ...order, 
            status, 
            updatedAt: new Date().toISOString(), 
            servedBy: status === 'served' ? (servedBy || order.servedBy) : order.servedBy 
          }
        : order
    ));

    try {
      // Then update the database
      await OrdersService.updateOrderStatus(tenantId, orderId, status, servedBy);
      
      // Show success feedback for important status changes
      if (status === 'served') {
        toast.success('Order marked as served', { duration: 2000 });
      } else if (status === 'preparing') {
        const wasServed = previousOrders.find(o => o.id === orderId)?.status === 'served';
        if (wasServed) {
          toast.info('Order moved back to preparing', { duration: 2000 });
        } else {
          toast.success('Order started', { duration: 2000 });
        }
      }
    } catch (err) {
      // Revert optimistic update on error
      setOrders(previousOrders);
      
      const errorMessage = err instanceof Error ? err.message : 'Failed to update order status';
      setError(errorMessage);
      console.error('Error updating order status:', err);
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, orders]);

  // Find or create tab for guest
  const findOrCreateTab = useCallback(async (
    tableId: string,
    tableNumber: number,
    guestId: string,
    partySize?: number,
    customerName?: string
  ): Promise<TableTab> => {
    try {
      // First, try to find an existing open tab for this guest
      let tab = await TabsService.findOpenTabForGuest(tenantId, guestId);
      
      if (!tab) {
        // Create a new tab
        tab = await TabsService.createTab(
          tenantId,
          tableId,
          tableNumber,
          guestId,
          partySize,
          customerName
        );
      } else {
        // If guest has a tab at a different table, add them to the current table's tab
        if (tab.tableId !== tableId) {
          // Check if there's already a tab at the current table
          const existingTabs = await TabsService.getOpenTabsForTable(tenantId, tableId);
          if (existingTabs.length > 0) {
            // Add guest to existing tab
            await TabsService.addGuestToTab(tenantId, existingTabs[0].id, guestId);
            tab = existingTabs[0];
          } else {
            // Create new tab at current table
            tab = await TabsService.createTab(
              tenantId,
              tableId,
              tableNumber,
              guestId,
              partySize,
              customerName
            );
          }
        }
      }
      
      return tab;
    } catch (err) {
      console.error('Error finding/creating tab:', err);
      throw err;
    }
  }, [tenantId]);

  // Get orders for a specific guest
  const getOrdersForGuest = useCallback((guestId: string): Order[] => {
    return orders.filter(order => {
      // This would need to be enhanced to track guest IDs properly
      // For now, we'll use a simple approach
      return order.customerName === guestId || orders.some(o => o.tabId === order.tabId);
    });
  }, [orders]);

  // Refresh orders manually
  const refreshOrders = useCallback(async (): Promise<void> => {
    await loadOrders();
  }, [loadOrders]);

  return {
    orders,
    loading,
    error,
    placeOrder,
    updateOrderStatus,
    findOrCreateTab,
    getOrdersForGuest,
    refreshOrders,
  };
}