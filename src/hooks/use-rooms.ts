import { useState, useEffect, useCallback, useRef } from 'react';
import { HotelRoom, RoomStatus } from '@/types/bar';
import { RoomsService } from '@/services/rooms';
import { useTenant } from '@/context/TenantContext';
import { useBranch } from '@/context/BranchContext';
import { useVisibleInterval } from '@/hooks/use-visible-interval';
import { toast } from 'sonner';
import { isSocketNormalClose } from '@/utils/supabase';

export function useRooms(branchId?: string) {
  const { currentTenant } = useTenant();
  const { currentBranch } = useBranch();
  const resolvedBranchId = branchId ?? currentBranch?.id;
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const tenantId = currentTenant?.id;

  // Load rooms from database
  const loadRooms = useCallback(async (opts?: { silent?: boolean }) => {
    if (!tenantId) {
      setRooms([]);
      setLoading(false);
      return;
    }

    try {
      if (!opts?.silent) {
        setLoading(true);
      }
      setError(null);
      const fetchedRooms = await RoomsService.getRooms(tenantId, resolvedBranchId);
      setRooms(fetchedRooms);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load rooms';
      setError(errorMessage);
      console.error('Error loading rooms:', err);
      if (!opts?.silent) {
        toast.error(errorMessage);
      }
    } finally {
      if (!opts?.silent) {
        setLoading(false);
      }
    }
  }, [tenantId, resolvedBranchId]);

  const loadRoomsRef = useRef(loadRooms);
  loadRoomsRef.current = loadRooms;

  // Set up real-time subscription for rooms
  useEffect(() => {
    if (!tenantId) return;

    loadRooms();

    const unsubscribe = RoomsService.subscribeToRooms(
      tenantId,
      (payload) => {
        try {
          const { eventType, newRecord, oldRecord } = RoomsService.parseRoomsRealtimePayload(payload);
          
          switch (eventType) {
            case 'INSERT':
              if (newRecord) {
                const newRoom = RoomsService.mapDatabaseToHotelRoom(newRecord as any);
                setRooms((prev) => {
                  // Check if room already exists to avoid duplicates
                  if (prev.some((r) => r.id === newRoom.id)) return prev;
                  return [...prev, newRoom].sort((a, b) => {
                    if (a.floor !== b.floor) return a.floor - b.floor;
                    return a.number.localeCompare(b.number, undefined, { numeric: true });
                  });
                });
                toast.success(`Room ${newRoom.number} added`);
              }
              break;

            case 'UPDATE':
              if (newRecord) {
                const updatedRoom = RoomsService.mapDatabaseToHotelRoom(newRecord as any);
                setRooms((prev) => {
                  const existingRoom = prev.find((r) => r.id === updatedRoom.id);
                  if (
                    existingRoom &&
                    JSON.stringify(existingRoom) === JSON.stringify(updatedRoom)
                  ) {
                    // No actual changes, skip update
                    return prev;
                  }
                  
                  return prev.map((room) => 
                    room.id === updatedRoom.id ? updatedRoom : room
                  ).sort((a, b) => {
                    if (a.floor !== b.floor) return a.floor - b.floor;
                    return a.number.localeCompare(b.number, undefined, { numeric: true });
                  });
                });
                
                // Show toast for status changes only
                const oldStatus = (oldRecord as { status?: string } | null)?.status;
                const newStatus = (newRecord as { status?: string }).status;
                if (oldRecord && oldStatus !== newStatus) {
                  const statusMessages = {
                    available: '✅ Room is now available',
                    occupied: '🔴 Room is now occupied',
                    reserved: '🟡 Room is now reserved',
                    maintenance: '🔧 Room is under maintenance',
                    out_of_order: '❌ Room is out of order',
                  };
                  const message = statusMessages[newStatus as keyof typeof statusMessages];
                  if (message) {
                    toast.info(`Room ${updatedRoom.number}: ${message}`, {
                      duration: 3000,
                    });
                  }
                }
              }
              break;

            case 'DELETE':
              if (oldRecord) {
                const roomId = (oldRecord as { id?: string }).id;
                const roomNumber = (oldRecord as { number?: string }).number;
                if (roomId) {
                  setRooms((prev) => prev.filter((r) => r.id !== roomId));
                  toast.info(`Room ${roomNumber || 'Unknown'} removed`);
                }
              }
              break;
          }
        } catch (err) {
          console.error('Rooms realtime handler error:', err);
        }
      },
      (error) => {
        if (isSocketNormalClose(error)) {
          console.warn('Room updates temporarily disconnected, auto-reconnecting...');
        } else {
          console.error('Room updates realtime error:', error);
          setError('Lost connection to room updates. Rooms may not update automatically.');
        }
      },
      `staff-${resolvedBranchId || 'main'}`,
      () => {
        setError(null);
        void loadRoomsRef.current({ silent: true });
      }
    );

    return unsubscribe;
  }, [tenantId, resolvedBranchId, loadRooms]);

  // Periodic refresh to ensure data consistency
  useVisibleInterval(
    () => {
      void loadRoomsRef.current({ silent: true });
    },
    10000, // 10 seconds
    !!tenantId
  );

  // Add room
  const addRoom = useCallback(async (roomData: Omit<HotelRoom, 'id'>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    try {
      const newRoom = await RoomsService.createRoom(tenantId, roomData, resolvedBranchId);
      // Optimistic update - the real-time subscription will handle the actual update
      setRooms(prev => {
        if (prev.some(r => r.id === newRoom.id)) return prev;
        return [...prev, newRoom].sort((a, b) => {
          if (a.floor !== b.floor) return a.floor - b.floor;
          return a.number.localeCompare(b.number, undefined, { numeric: true });
        });
      });
      toast.success(`Room ${newRoom.number} created successfully`);
      return newRoom;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create room';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, resolvedBranchId]);

  // Update room
  const updateRoom = useCallback(async (roomId: string, updates: Partial<HotelRoom>) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    // Optimistic update
    const originalRoom = rooms.find(r => r.id === roomId);
    if (originalRoom) {
      const optimisticRoom = { ...originalRoom, ...updates };
      setRooms(prev => prev.map(room => 
        room.id === roomId ? optimisticRoom : room
      ));
    }

    try {
      const updatedRoom = await RoomsService.updateRoom(tenantId, roomId, updates);
      // The real-time subscription will handle the final update
      return updatedRoom;
    } catch (err) {
      // Revert optimistic update on error
      if (originalRoom) {
        setRooms(prev => prev.map(room => 
          room.id === roomId ? originalRoom : room
        ));
      }
      const errorMessage = err instanceof Error ? err.message : 'Failed to update room';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, rooms]);

  // Set room status
  const setRoomStatus = useCallback(async (roomId: string, status: RoomStatus) => {
    return updateRoom(roomId, { status });
  }, [updateRoom]);

  // Remove room
  const removeRoom = useCallback(async (roomId: string) => {
    if (!tenantId) {
      toast.error('No tenant selected');
      return;
    }

    // Optimistic update
    const originalRooms = rooms;
    const roomToRemove = rooms.find(r => r.id === roomId);
    setRooms(prev => prev.filter(room => room.id !== roomId));

    try {
      await RoomsService.deleteRoom(tenantId, roomId);
      toast.success(`Room ${roomToRemove?.number || 'Unknown'} removed successfully`);
    } catch (err) {
      // Revert optimistic update on error
      setRooms(originalRooms);
      const errorMessage = err instanceof Error ? err.message : 'Failed to remove room';
      toast.error(errorMessage);
      throw err;
    }
  }, [tenantId, rooms]);

  // Get room by ID
  const getRoom = useCallback((roomId: string) => {
    return rooms.find(room => room.id === roomId);
  }, [rooms]);

  // Get rooms by floor
  const getRoomsByFloor = useCallback((floor: number) => {
    return rooms.filter(room => room.floor === floor);
  }, [rooms]);

  // Get unique floors
  const getFloors = useCallback(() => {
    const floors = Array.from(new Set(rooms.map(r => r.floor))).sort((a, b) => a - b);
    return floors;
  }, [rooms]);

  // Get unique room types
  const getRoomTypes = useCallback(() => {
    const types = Array.from(new Set(rooms.map(r => r.type)));
    return types.sort();
  }, [rooms]);

  return {
    rooms,
    loading,
    error,
    addRoom,
    updateRoom,
    setRoomStatus,
    removeRoom,
    getRoom,
    getRoomsByFloor,
    getFloors,
    getRoomTypes,
    refreshRooms: loadRooms,
  };
}