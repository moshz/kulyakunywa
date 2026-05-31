import { useState, useEffect, useCallback, useRef } from 'react';
import { BarTable, Drink, HotelRoom } from '@/types/bar';
import { CustomerService, CustomerTenant } from '@/services/customer';
import { TablesService } from '@/services/tables';
import { RoomsService } from '@/services/rooms';
import { CustomerUrlUtils } from '@/utils/customer-url';
import type { VenueProfile } from '@/lib/print-thermal';

interface CustomerData {
  tenant: CustomerTenant | null;
  table: BarTable | null;
  room: HotelRoom | null;
  drinks: Drink[];
  venueProfile: VenueProfile | null;
  loading: boolean;
  error: string | null;
}

export function useCustomerData(tableId?: string, roomId?: string) {
  const [data, setData] = useState<CustomerData>({
    tenant: null,
    table: null,
    room: null,
    drinks: [],
    venueProfile: null,
    loading: true,
    error: null,
  });

  const loadCustomerData = useCallback(async () => {
    try {
      setData((prev) => ({ ...prev, loading: true, error: null }));

      const tenant = await CustomerService.resolveTenant();
      if (!tenant) {
        throw new Error(
          'Business not specified. Please scan a valid QR code or use a proper business link. If you arrived here from a QR code, please try scanning it again.'
        );
      }

      if (roomId) {
        const validation = await CustomerService.validateRoomAccess(
          tenant.slug,
          roomId,
          tenant.id
        );
        if (!validation) {
          throw new Error(
            `Room not found or access denied. Please scan a valid room QR code from ${tenant.name}.`
          );
        }

        const { room } = validation;
        const [drinks, venueProfile] = await Promise.all([
          CustomerService.getDrinksForCustomer(tenant.id),
          CustomerService.getVenueProfile(tenant.id, tenant.name),
        ]);

        setData({
          tenant,
          table: null,
          room,
          drinks,
          venueProfile,
          loading: false,
          error: null,
        });
        return;
      }

      if (tableId) {
        const validation = await CustomerService.validateTableAccess(
          tenant.slug,
          tableId,
          tenant.id
        );
        if (!validation) {
          throw new Error(
            `Table not found or access denied. Please scan a valid table QR code from ${tenant.name}.`
          );
        }

        const { table } = validation;
        const [drinks, venueProfile] = await Promise.all([
          CustomerService.getDrinksForCustomer(tenant.id),
          CustomerService.getVenueProfile(tenant.id, tenant.name),
        ]);

        setData({
          tenant,
          table,
          room: null,
          drinks,
          venueProfile,
          loading: false,
          error: null,
        });
        return;
      }

      const venueProfile = await CustomerService.getVenueProfile(tenant.id, tenant.name);
      setData({
        tenant,
        table: null,
        room: null,
        drinks: [],
        venueProfile,
        loading: false,
        error: null,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load data';
      setData((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      console.error('Error loading customer data:', err);
    }
  }, [tableId, roomId]);

  useEffect(() => {
    loadCustomerData();
  }, [loadCustomerData]);

  const refreshData = useCallback(() => {
    loadCustomerData();
  }, [loadCustomerData]);

  return {
    ...data,
    refreshData,
  };
}

export function useCustomerTables() {
  const [data, setData] = useState<{
    tenant: CustomerTenant | null;
    tables: BarTable[];
    venueProfile: VenueProfile | null;
    loading: boolean;
    error: string | null;
  }>({
    tenant: null,
    tables: [],
    venueProfile: null,
    loading: true,
    error: null,
  });

  const tablesRef = useRef<BarTable[]>([]);

  const loadData = useCallback(async () => {
    try {
      setData((prev) => ({ ...prev, loading: true, error: null }));

      const tenant = await CustomerService.resolveTenant();
      if (!tenant) {
        throw new Error('Business not specified. Please scan a valid QR code or use a proper business link.');
      }

      const [tables, venueProfile] = await Promise.all([
        CustomerService.getTablesForCustomer(tenant.id),
        CustomerService.getVenueProfile(tenant.id, tenant.name),
      ]);

      setData({
        tenant,
        tables,
        venueProfile,
        loading: false,
        error: null,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load data';
      setData((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      console.error('Error loading customer tables:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription for table status changes
  useEffect(() => {
    const tenant = data.tenant;
    if (!tenant) return;

    tablesRef.current = data.tables;

    const unsubscribe = TablesService.subscribeToTables(
      tenant.id,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = TablesService.parseTablesRealtimePayload(payload);
          switch (eventType) {
            case 'INSERT':
              if (newRecord) {
                const newTable = TablesService.mapDatabaseToBarTable(newRecord as any);
                setData((prev) => ({
                  ...prev,
                  tables: [...prev.tables, newTable].sort((a, b) => a.number - b.number),
                }));
              }
              break;
            case 'UPDATE':
              if (newRecord) {
                const updatedTable = TablesService.mapDatabaseToBarTable(newRecord as any);
                setData((prev) => ({
                  ...prev,
                  tables: prev.tables
                    .map((t) => (t.id === updatedTable.id ? updatedTable : t))
                    .sort((a, b) => a.number - b.number),
                }));
              }
              break;
            case 'DELETE':
              if (oldRecord) {
                const tableId = (oldRecord as { id?: string }).id;
                if (tableId) {
                  setData((prev) => ({
                    ...prev,
                    tables: prev.tables.filter((t) => t.id !== tableId),
                  }));
                }
              }
              break;
          }
        } catch (err) {
          console.error('Customer tables realtime handler error:', err);
        }
      },
      undefined,
      'customer',
      () => {
        // Reconcile after reconnect
        CustomerService.getTablesForCustomer(tenant.id).then((tables) => {
          setData((prev) => ({ ...prev, tables }));
        }).catch(() => {});
      }
    );

    return unsubscribe;
  }, [data.tenant]);

  return {
    ...data,
    refreshData: loadData,
  };
}

export function useCustomerRooms() {
  const [data, setData] = useState<{
    tenant: CustomerTenant | null;
    rooms: HotelRoom[];
    venueProfile: VenueProfile | null;
    loading: boolean;
    error: string | null;
  }>({
    tenant: null,
    rooms: [],
    venueProfile: null,
    loading: true,
    error: null,
  });

  const loadData = useCallback(async () => {
    try {
      setData((prev) => ({ ...prev, loading: true, error: null }));

      const tenant = await CustomerService.resolveTenant();
      if (!tenant) {
        throw new Error('Business not specified. Please scan a valid QR code or use a proper business link.');
      }

      const [rooms, venueProfile] = await Promise.all([
        CustomerService.getRoomsForCustomer(tenant.id),
        CustomerService.getVenueProfile(tenant.id, tenant.name),
      ]);

      setData({
        tenant,
        rooms,
        venueProfile,
        loading: false,
        error: null,
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load data';
      setData((prev) => ({
        ...prev,
        loading: false,
        error: errorMessage,
      }));
      console.error('Error loading customer rooms:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription for room status changes
  useEffect(() => {
    const tenant = data.tenant;
    if (!tenant) return;

    const unsubscribe = RoomsService.subscribeToRooms(
      tenant.id,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = RoomsService.parseRoomsRealtimePayload(payload);
          switch (eventType) {
            case 'INSERT':
              if (newRecord) {
                const newRoom = RoomsService.mapDatabaseToHotelRoom(newRecord as any);
                setData((prev) => ({
                  ...prev,
                  rooms: [...prev.rooms, newRoom].sort((a, b) => Number(a.number) - Number(b.number)),
                }));
              }
              break;
            case 'UPDATE':
              if (newRecord) {
                const updatedRoom = RoomsService.mapDatabaseToHotelRoom(newRecord as any);
                setData((prev) => ({
                  ...prev,
                  rooms: prev.rooms
                    .map((r) => (r.id === updatedRoom.id ? updatedRoom : r))
                    .sort((a, b) => Number(a.number) - Number(b.number)),
                }));
              }
              break;
            case 'DELETE':
              if (oldRecord) {
                const roomId = (oldRecord as { id?: string }).id;
                if (roomId) {
                  setData((prev) => ({
                    ...prev,
                    rooms: prev.rooms.filter((r) => r.id !== roomId),
                  }));
                }
              }
              break;
          }
        } catch (err) {
          console.error('Customer rooms realtime handler error:', err);
        }
      },
      undefined,
      'customer',
      () => {
        CustomerService.getRoomsForCustomer(tenant.id).then((rooms) => {
          setData((prev) => ({ ...prev, rooms }));
        }).catch(() => {});
      }
    );

    return unsubscribe;
  }, [data.tenant]);

  return {
    ...data,
    refreshData: loadData,
  };
}

/** Persist tenant from QR when landing on a customer route. */
export function usePersistTenantFromUrl() {
  useEffect(() => {
    CustomerUrlUtils.getTenantFromQuery();
  }, []);
}
