import { useState, useEffect, useCallback, useRef } from 'react';
import { ServiceRequest, ServiceRequestType, ServiceRequestsService } from '@/services/service-requests';
import { recordWaterChargeOnTab } from '@/services/chargeable-tab-lines';
import { toast } from 'sonner';
import { useVisibleInterval } from '@/hooks/use-visible-interval';
import { isSocketNormalClose } from '@/utils/supabase';

interface UseCustomerServiceRequestsOptions {
  tenantId: string;
  tableId: string;
  roomId?: string;
  roomNumber?: string;
  tabId?: string;
  enabled?: boolean;
}

interface UseCustomerServiceRequestsReturn {
  serviceRequests: ServiceRequest[];
  loading: boolean;
  error: string | null;
  
  // Service request operations
  createServiceRequest: (
    type: ServiceRequestType,
    note?: string,
    chargedAmount?: number,
    split?: ServiceRequest['split'],
    tabId?: string,
    tableNumber?: number,
    waterCharge?: { unitPrice: number; quantity: number; label: string }
  ) => Promise<ServiceRequest | null>;
  
  refreshServiceRequests: () => Promise<void>;
}

export function useCustomerServiceRequests({ 
  tenantId, 
  tableId,
  roomId,
  roomNumber,
  tabId,
  enabled = true 
}: UseCustomerServiceRequestsOptions): UseCustomerServiceRequestsReturn {
  const seatId = roomId || tableId;
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load initial service requests for this table
  const loadServiceRequests = useCallback(async (opts?: { silent?: boolean }) => {
    if (!enabled || !tenantId || !seatId) return;

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);

      const requests = roomId
        ? await ServiceRequestsService.getServiceRequestsForRoom(tenantId, roomId)
        : await ServiceRequestsService.getServiceRequestsForTable(tenantId, tableId);

      setServiceRequests(requests);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load service requests';
      setError(errorMessage);
      console.error('Error loading customer service requests:', err);
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [tenantId, tableId, roomId, enabled, seatId]);

  const loadServiceRequestsRef = useRef(loadServiceRequests);
  loadServiceRequestsRef.current = loadServiceRequests;

  // Set up real-time subscription for service requests
  useEffect(() => {
    if (!enabled || !tenantId || !seatId) return;

    loadServiceRequests();

    const isRoom = !!roomId;
    const seatFilterId = roomId || tableId;

    const unsubscribe = ServiceRequestsService.subscribeToServiceRequests(
      tenantId,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } =
            ServiceRequestsService.parseServiceRequestsRealtimePayload(payload);
          const newTid = ServiceRequestsService.realtimeServiceRequestTableId(newRecord);
          const oldTid = ServiceRequestsService.realtimeServiceRequestTableId(oldRecord);
          const newRid = ServiceRequestsService.realtimeServiceRequestRoomId(newRecord);
          const oldRid = ServiceRequestsService.realtimeServiceRequestRoomId(oldRecord);

          const touchesOurSeat = isRoom
            ? newRid === roomId || oldRid === roomId
            : newTid === tableId || oldTid === tableId;
          if (!touchesOurSeat) return;

          switch (eventType) {
            case 'INSERT': {
              const matchesSeat = isRoom ? newRid === roomId : newTid === tableId;
              if (matchesSeat && newRecord) {
                const newRequest = ServiceRequestsService.transformDatabaseServiceRequest(newRecord);
                setServiceRequests((prev) => {
                  const exists = prev.some((r) => r.id === newRequest.id);
                  if (exists) return prev;
                  return [newRequest, ...prev];
                });
              }
              break;
            }

            case 'UPDATE':
              if (newRecord) {
                const updatedRequest = ServiceRequestsService.transformDatabaseServiceRequest(newRecord);
                const currentlyBelongs = isRoom ? newRid === roomId : newTid === tableId;
                const previouslyBelonged = isRoom ? oldRid === roomId : oldTid === tableId;

                if (currentlyBelongs) {
                  setServiceRequests((prev) => {
                    const idx = prev.findIndex((r) => r.id === updatedRequest.id);
                    if (idx >= 0) {
                      return prev.map((r) => (r.id === updatedRequest.id ? updatedRequest : r));
                    }
                    return [updatedRequest, ...prev];
                  });
                } else if (previouslyBelonged && !currentlyBelongs) {
                  setServiceRequests((prev) => prev.filter((r) => r.id !== updatedRequest.id));
                }

                if (currentlyBelongs && oldRecord) {
                  if (!oldRecord.acknowledged_at && (newRecord as { acknowledged_at?: string }).acknowledged_at) {
                    toast.info('Staff has seen your request', {
                      description: getRequestDescription(updatedRequest.type),
                    });
                  }

                  if (!oldRecord.resolved && (newRecord as { resolved?: boolean }).resolved) {
                    toast.success('Request completed!', {
                      description: getRequestDescription(updatedRequest.type),
                    });
                  }
                }
              }
              break;

            case 'DELETE':
              if (oldRecord) {
                const deletedBelonged = isRoom ? oldRid === roomId : oldTid === tableId;
                if (deletedBelonged) {
                  const id = (oldRecord as { id?: string }).id;
                  if (id) setServiceRequests((prev) => prev.filter((r) => r.id !== id));
                }
              }
              break;
          }
        } catch (e) {
          console.error('Customer service requests realtime handler error:', e);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Service request updates temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Service request updates realtime error:', error);
          setError('Lost connection to service updates. Your requests may not update automatically.');
        }
      },
      `customer-${seatId}`,
      () => {
        setError(null);
        void loadServiceRequests();
      }
    );

    return unsubscribe;
  }, [tenantId, tableId, roomId, seatId, enabled, loadServiceRequests]);

  useVisibleInterval(
    () => {
      void loadServiceRequestsRef.current({ silent: true });
    },
    4000,
    enabled && !!tenantId && !!seatId
  );

  // Create a new service request
  const createServiceRequest = useCallback(async (
    type: ServiceRequestType,
    note?: string,
    chargedAmount?: number,
    split?: ServiceRequest['split'],
    providedTabId?: string,
    providedTableNumber?: number,
    waterCharge?: { unitPrice: number; quantity: number; label: string }
  ): Promise<ServiceRequest | null> => {
    const tabIdToUse = providedTabId || tabId;
    
    if (!tabIdToUse) {
      toast.error('Unable to send request. Please try again.');
      return null;
    }

    // Create optimistic request for immediate UI feedback
    const optimisticRequestTableNumber = roomId
      ? 0
      : (providedTableNumber || parseInt(tableId?.split('-').pop() || '1'));
    const optimisticRequest: ServiceRequest = {
      id: `temp-${Date.now()}`, // Temporary ID
      tenantId,
      tabId: tabIdToUse,
      tableId: tableId || '',
      tableNumber: optimisticRequestTableNumber,
      roomId: roomId || undefined,
      roomNumber: roomNumber || undefined,
      type,
      note,
      chargedAmount,
      split,
      resolved: false,
      createdAt: new Date().toISOString(),
    };

    // Add optimistic request immediately
    setServiceRequests(prev => [optimisticRequest, ...prev]);
    
    // Show immediate feedback
    toast.success(`Request sent!`, {
      description: getRequestDescription(type),
    });

    try {
      const tableNumber = roomId ? 0 : (providedTableNumber || parseInt(tableId?.split('-').pop() || '1'));
      
      const request = await ServiceRequestsService.createServiceRequest(
        tenantId,
        tabIdToUse,
        roomId
          ? { roomId, roomNumber: roomNumber ?? roomId }
          : { tableId, tableNumber },
        type,
        note,
        chargedAmount,
        split
      );

      // Replace optimistic request with real one
      setServiceRequests(prev => 
        prev.map(r => r.id === optimisticRequest.id ? request : r)
      );

      if (
        type === 'water' &&
        chargedAmount &&
        chargedAmount > 0 &&
        waterCharge &&
        waterCharge.unitPrice > 0 &&
        waterCharge.quantity > 0
      ) {
        try {
          await recordWaterChargeOnTab({
            tenantId,
            tabId: tabIdToUse,
            tableId: roomId ? undefined : tableId,
            tableNumber: roomId ? undefined : tableNumber,
            roomId: roomId || undefined,
            roomNumber: roomNumber || undefined,
            serviceRequestId: request.id,
            unitPrice: waterCharge.unitPrice,
            quantity: waterCharge.quantity,
            label: waterCharge.label,
          });
        } catch (chargeErr) {
          console.error('Water charge order failed:', chargeErr);
          toast.error('Water was requested but could not be added to your tab. Please tell staff.');
        }
      }

      return request;
    } catch (err) {
      // Remove optimistic request on error
      setServiceRequests(prev => prev.filter(r => r.id !== optimisticRequest.id));
      
      const errorMessage = err instanceof Error ? err.message : 'Failed to send request';
      setError(errorMessage);
      console.error('Error creating service request:', err);
      toast.error(errorMessage);
      return null;
    }
  }, [tenantId, tableId, tabId]);

  // Refresh service requests manually
  const refreshServiceRequests = useCallback(async (): Promise<void> => {
    await loadServiceRequests();
  }, [loadServiceRequests]);

  return {
    serviceRequests,
    loading,
    error,
    createServiceRequest,
    refreshServiceRequests,
  };
}

// Helper function to get user-friendly descriptions
function getRequestDescription(type: ServiceRequestType): string {
  switch (type) {
    case 'waiter':
      return 'A waiter will come to your table';
    case 'water':
      return 'Water will be brought to your table';
    case 'bill':
      return 'Your bill will be prepared';
    default:
      return 'Your request is being processed';
  }
}