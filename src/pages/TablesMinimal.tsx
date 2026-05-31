import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useTables } from "@/hooks/use-tables";
import { useRooms } from "@/hooks/use-rooms";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useBar } from "@/context/BarContext";
import { useRealTimeOrders } from "@/hooks/use-real-time-orders";
import { useTableTabs } from "@/hooks/use-table-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetClose } from "@/components/ui/sheet";
import { toast } from 'sonner';
import { Plus, X, Utensils, Bed, Building, Users, Search, LayoutGrid, List, Pencil, Trash2, AlertTriangle, RefreshCw, Merge, Move, Ban } from "lucide-react";
import { BarTable, TableStatus, TableTab, HotelRoom, RoomStatus } from "@/types/bar";
import { UpgradePrompt } from "@/components/billing/UpgradePrompt";
import { AddRoomDialog } from "@/components/rooms/AddRoomDialog";
import { TablesService } from "@/services/tables";

type ViewMode = "grid" | "list";

export default function TablesMinimal() {
  // ALL HOOKS FIRST
  const { tables, loading: tablesLoading, error: tablesError, addTable, updateTable, setTableStatus, removeTable, refreshTables } = useTables();
  const { rooms, loading: roomsLoading, error: roomsError, addRoom, updateRoom, setRoomStatus, removeRoom, getFloors, refreshRooms } = useRooms();
  const { isManager, isSuperAdmin, currentTenant } = useTenant();
  const { withinLimit } = useSubscription();
  
  const [activeTab, setActiveTab] = useState<"tables" | "rooms">("tables");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date>(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [editTable, setEditTable] = useState<BarTable | null>(null);
  const [editRoom, setEditRoom] = useState<HotelRoom | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: "table" | "room"; id: string; label: string } | null>(null);
  const [upgrade, setUpgrade] = useState<null | { limit: "tables" | "zones" | "staff"; action: string }>(null);
  const { getOrdersForTab: getOrdersForTabCtx, serviceRequests, resolveServiceRequest, formatPrice } = useBar();

  // Use real-time orders for accurate tab totals
  const { orders } = useRealTimeOrders({
    tenantId: currentTenant?.id || '',
    enabled: !!currentTenant?.id,
  });

  // Real-time getOrdersForTab
  const getOrdersForTab = (tabId: string) => orders.filter((o) => o.tabId === tabId);
  const { getOpenTabsForTable, closeTab, closeAllTabsForTable, moveTab, mergeTabs, openWalkInTab } = useTableTabs(currentTenant?.id, setTableStatus);

  const [detailTable, setDetailTable] = useState<BarTable | null>(null);
  const [detailRoom, setDetailRoom] = useState<HotelRoom | null>(null);
  const [isStatusUpdating, setIsStatusUpdating] = useState(false);
  const [moveTabTarget, setMoveTabTarget] = useState<{ tab: TableTab; sourceTable: BarTable } | null>(null);
  const [moveTargetId, setMoveTargetId] = useState<string>("");
  const [mergeTabSource, setMergeTabSource] = useState<{ tab: TableTab; siblingTabs: TableTab[] } | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string>("");

  const saveViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem("bar-os:view-mode", mode);
  };

  useEffect(() => {
    const saved = localStorage.getItem("bar-os:view-mode") as ViewMode | null;
    if (saved === "grid" || saved === "list") setViewMode(saved);
  }, []);
  
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!(isManager || isSuperAdmin) && editMode) setEditMode(false);
  }, [isManager, isSuperAdmin, editMode]);

  // Update "last synced" whenever fresh data arrives from hooks
  useEffect(() => {
    if (!tablesLoading) setLastSynced(new Date());
  }, [tables]);
  useEffect(() => {
    if (!roomsLoading) setLastSynced(new Date());
  }, [rooms]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refreshTables({ silent: true }),
      refreshRooms({ silent: true }),
    ]);
    setLastSynced(new Date());
    setRefreshing(false);
    toast.success('Data synced');
  }, [refreshTables, refreshRooms]);

  const loading = activeTab === "tables" ? tablesLoading : roomsLoading;
  const error = activeTab === "tables" ? tablesError : roomsError;

  const sq = search.toLowerCase().trim();

  const filteredTables = useMemo(() => {
    if (!sq) return tables;
    return tables.filter(t =>
      String(t.number).includes(sq) ||
      t.zone.toLowerCase().includes(sq) ||
      t.status.toLowerCase().includes(sq) ||
      t.shape.toLowerCase().includes(sq)
    );
  }, [tables, sq]);

  const filteredRooms = useMemo(() => {
    if (!sq) return rooms;
    return rooms.filter(r =>
      r.number.toLowerCase().includes(sq) ||
      r.name?.toLowerCase().includes(sq) ||
      r.type.toLowerCase().includes(sq) ||
      r.status.toLowerCase().includes(sq) ||
      String(r.floor).includes(sq)
    );
  }, [rooms, sq]);

  const handleTableStatusUpdate = useCallback(async (tableId: string, status: TableStatus) => {
    setIsStatusUpdating(true);
    try {
      await setTableStatus(tableId, status);
      toast.success(`Table status updated to ${status}`);
    } catch {
      toast.error("Failed to update table status");
    } finally {
      setIsStatusUpdating(false);
    }
  }, [setTableStatus]);

  const handleRoomStatusUpdate = useCallback(async (roomId: string, status: RoomStatus) => {
    setIsStatusUpdating(true);
    try {
      await setRoomStatus(roomId, status);
      toast.success(`Room status updated to ${status.replace('_', ' ')}`);
    } catch {
      toast.error("Failed to update room status");
    } finally {
      setIsStatusUpdating(false);
    }
  }, [setRoomStatus]);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === "table") {
        await removeTable(deleteTarget.id);
      } else {
        await removeRoom(deleteTarget.id);
      }
      toast.success(`${deleteTarget.type === "table" ? "Table" : "Room"} ${deleteTarget.label} deleted`);
    } catch {
      toast.error(`Failed to delete ${deleteTarget.type}`);
    }
    setDeleteTarget(null);
  }, [deleteTarget, removeTable, removeRoom]);

  const handleTabClose = useCallback(async (tab: TableTab) => {
    const relatedSrs = serviceRequests.filter((sr) => sr.tabId === tab.id && !sr.resolved);
    for (const sr of relatedSrs) {
      resolveServiceRequest(sr.id);
    }
    await closeTab(tab.id);
    if (detailTable && getOpenTabsForTable(detailTable.id).length <= 1) {
      setDetailTable((prev) => prev ? { ...prev, status: "cleaning" } : null);
    }
  }, [serviceRequests, resolveServiceRequest, closeTab, detailTable, getOpenTabsForTable]);

  const handleTabMove = useCallback(async (tabId: string, destTableId: string) => {
    await moveTab(tabId, destTableId, tables);
    setMoveTabTarget(null);
    setDetailTable(null);
  }, [moveTab, tables]);

  const handleTabMerge = useCallback(async (sourceId: string, targetId: string) => {
    await mergeTabs(sourceId, targetId);
    setMergeTabSource(null);
  }, [mergeTabs]);

  const handleCloseAllTabs = useCallback(async () => {
    if (!detailTable) return;
    const onTable = getOpenTabsForTable(detailTable.id);
    for (const tab of onTable) {
      const relatedSrs = serviceRequests.filter((sr) => sr.tabId === tab.id && !sr.resolved);
      for (const sr of relatedSrs) {
        resolveServiceRequest(sr.id);
      }
    }
    await closeAllTabsForTable(detailTable);
    setDetailTable(null);
  }, [detailTable, getOpenTabsForTable, serviceRequests, resolveServiceRequest, closeAllTabsForTable]);

  const formatIdleTime = (openedAt: string) => {
    const mins = Math.floor((Date.now() - new Date(openedAt).getTime()) / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}min`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return `${hrs}h ${rem}m`;
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error}</div>;
  }

  if (!currentTenant) {
    return <div>No tenant selected</div>;
  }

  const canManageTables = isManager || isSuperAdmin;

  const roomCounts = {
    available: rooms.filter((r) => r.status === "available").length,
    occupied: rooms.filter((r) => r.status === "occupied").length,
    reserved: rooms.filter((r) => r.status === "reserved").length,
    maintenance: rooms.filter((r) => r.status === "maintenance").length,
    out_of_order: rooms.filter((r) => r.status === "out_of_order").length,
  };

  const floors = getFloors();

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-medium text-foreground">Tables & Rooms</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            Manage your floor and rooms
            {!canManageTables && <span className="ml-1.5 text-[11px]">· View-only</span>}
          </p>
        </div>
        
        <div className="flex items-center gap-1.5">
          <div className="flex items-center text-[11px] text-muted-foreground whitespace-nowrap">
            <RefreshCw className={`h-3 w-3 mr-1 ${refreshing ? 'animate-spin' : ''}`} />
            {lastSynced.toLocaleTimeString()}
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh data"
            className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <div className="flex items-center border border-border rounded-md overflow-hidden h-7">
            <button
              onClick={() => saveViewMode("grid")}
              className={`px-1.5 h-full flex items-center justify-center transition-colors ${
                viewMode === "grid" ? "bg-secondary text-foreground" : "bg-transparent text-muted-foreground hover:text-foreground"
              }`}
              title="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => saveViewMode("list")}
              className={`px-1.5 h-full flex items-center justify-center transition-colors ${
                viewMode === "list" ? "bg-secondary text-foreground" : "bg-transparent text-muted-foreground hover:text-foreground"
              }`}
              title="List view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>

          {canManageTables && (
            <>
              {activeTab === "tables" && (
                <button
                  onClick={() => {
                    if (!withinLimit("tables", tables.length)) {
                      setUpgrade({ limit: "tables", action: "add more tables" });
                      return;
                    }
                    setShowAdd(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Table
                </button>
              )}
              {activeTab === "rooms" && (
                <button
                  onClick={() => {
                    if (!withinLimit("zones", rooms.length)) {
                      setUpgrade({ limit: "zones", action: "add more rooms" });
                      return;
                    }
                    setShowAddRoom(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Room
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          placeholder={activeTab === "tables" ? "Search tables by number, zone, status..." : "Search rooms by number, name, type, status, floor..."}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-9 pl-8 pr-3 rounded-md border border-border bg-transparent text-[13px] placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
        />
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "tables" | "rooms")}>
        <TabsList className="w-full justify-start gap-0 h-auto pb-0 bg-transparent border-b border-border rounded-none p-0">
          <TabsTrigger value="tables" className="gap-1.5 rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-2 pt-0 text-[13px] font-normal data-[state=active]:font-medium text-muted-foreground data-[state=active]:text-foreground mr-5 transition-none">
            <Utensils className="h-3.5 w-3.5" />
            Tables
          </TabsTrigger>
          <TabsTrigger value="rooms" className="gap-1.5 rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 pb-2 pt-0 text-[13px] font-normal data-[state=active]:font-medium text-muted-foreground data-[state=active]:text-foreground transition-none">
            <Bed className="h-3.5 w-3.5" />
            Rooms
          </TabsTrigger>
        </TabsList>

        {/* ==================== TABLES TAB ==================== */}
        <TabsContent value="tables" className="space-y-5">
          <div className="grid grid-cols-3 gap-px bg-border rounded-lg overflow-hidden">
            {[
              { label: "Total Tables", value: tables.length, desc: "All tables" },
              { label: "Available", value: tables.filter(t => t.status === 'available').length, desc: "Ready for guests" },
              { label: "Occupied", value: tables.filter(t => t.status === 'occupied').length, desc: "Currently in use" },
            ].map((stat) => (
              <div key={stat.label} className="bg-card px-4 py-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                <p className="text-xl font-semibold text-foreground mt-0.5">{stat.value}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">{stat.desc}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-medium text-foreground">
                {sq ? `Tables (${filteredTables.length} of ${tables.length})` : "All Tables"}
              </h3>
            </div>
            {filteredTables.length === 0 ? (
              <div className="text-center py-10">
                <Utensils className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-[13px] text-muted-foreground mb-3">
                  {sq ? "No tables match your search" : "No tables configured yet"}
                </p>
                {!sq && canManageTables && (
                  <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
                    <Plus className="h-3.5 w-3.5" /> Add Your First Table
                  </button>
                )}
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredTables.map((table) => (
                  <div
                    key={table.id}
                    className="border border-border rounded-lg px-3.5 py-3 cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => setDetailTable(table)}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5">T{table.number}</span>
                        <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                          table.status === 'available' ? 'bg-green-50 text-green-700' :
                          table.status === 'occupied' ? 'bg-red-50 text-red-700' :
                          table.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                          'bg-gray-50 text-gray-700'
                        }`}>
                          {table.status}
                        </span>
                      </div>
                      {canManageTables && (
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={(e) => { e.stopPropagation(); setEditTable(table); }}
                            className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                            title="Edit table"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: "table", id: table.id, label: String(table.number) }); }}
                            className="h-6 w-6 flex items-center justify-center rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete table"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="text-[12px] text-muted-foreground space-y-0.5">
                      <p><span className="text-foreground/60">Zone:</span> {table.zone}</p>
                      <p><span className="text-foreground/60">Seats:</span> {table.seats}</p>
                      <p><span className="text-foreground/60">Shape:</span> <span className="capitalize">{table.shape}</span></p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Number</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Status</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Zone</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Seats</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Shape</th>
                      {canManageTables && <th className="text-left font-medium text-muted-foreground px-3 py-2">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTables.map((table) => (
                      <tr key={table.id} className="border-b border-border last:border-0 cursor-pointer hover:bg-accent/40 transition-colors" onClick={() => setDetailTable(table)}>
                        <td className="px-3 py-2.5 font-medium text-foreground">Table {table.number}</td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                            table.status === 'available' ? 'bg-green-50 text-green-700' :
                            table.status === 'occupied' ? 'bg-red-50 text-red-700' :
                            table.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                            'bg-gray-50 text-gray-700'
                          }`}>
                            {table.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">{table.zone}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{table.seats}</td>
                        <td className="px-3 py-2.5 text-muted-foreground capitalize">{table.shape}</td>
                        {canManageTables && (
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-0.5">
                              <button
                                onClick={(e) => { e.stopPropagation(); setEditTable(table); }}
                                className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                title="Edit table"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: "table", id: table.id, label: String(table.number) }); }}
                                className="h-6 w-6 flex items-center justify-center rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                title="Delete table"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ==================== ROOMS TAB ==================== */}
        <TabsContent value="rooms" className="space-y-5">
          <div className="grid grid-cols-5 gap-px bg-border rounded-lg overflow-hidden">
            {[
              { label: "Total Rooms", value: rooms.length, desc: "All rooms" },
              { label: "Available", value: roomCounts.available, desc: "Ready for guests" },
              { label: "Occupied", value: roomCounts.occupied, desc: "Currently in use" },
              { label: "Maintenance", value: roomCounts.maintenance, desc: "Under maintenance" },
              { label: "Floors", value: floors.length, desc: "Total floors" },
            ].map((stat) => (
              <div key={stat.label} className="bg-card px-4 py-3">
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                <p className="text-xl font-semibold text-foreground mt-0.5">{stat.value}</p>
                <p className="text-[12px] text-muted-foreground mt-0.5">{stat.desc}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-medium text-foreground">
                {sq ? `Rooms (${filteredRooms.length} of ${rooms.length})` : "All Rooms"}
              </h3>
            </div>
            {filteredRooms.length === 0 ? (
              <div className="text-center py-10">
                <Bed className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                <p className="text-[13px] text-muted-foreground mb-3">
                  {sq ? "No rooms match your search" : "No rooms configured yet"}
                </p>
                {!sq && canManageTables && (
                  <button onClick={() => setShowAddRoom(true)} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[13px] font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
                    <Plus className="h-3.5 w-3.5" /> Add Your First Room
                  </button>
                )}
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredRooms.map((room) => (
                  <div
                    key={room.id}
                    className="border border-border rounded-lg px-3.5 py-3 cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => setDetailRoom(room)}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5">R{room.number}</span>
                        <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                          room.status === 'available' ? 'bg-green-50 text-green-700' :
                          room.status === 'occupied' ? 'bg-red-50 text-red-700' :
                          room.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                          room.status === 'maintenance' ? 'bg-orange-50 text-orange-700' :
                          'bg-gray-50 text-gray-700'
                        }`}>
                          {room.status.replace('_', ' ')}
                        </span>
                      </div>
                      {canManageTables && (
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={(e) => { e.stopPropagation(); setEditRoom(room); }}
                            className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                            title="Edit room"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: "room", id: room.id, label: room.number }); }}
                            className="h-6 w-6 flex items-center justify-center rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete room"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                    {room.name && (
                      <p className="text-[13px] font-medium text-foreground mb-1.5">{room.name}</p>
                    )}
                    <div className="text-[12px] text-muted-foreground space-y-0.5">
                      <div className="flex items-center gap-1">
                        <Building className="h-3 w-3" />
                        <span>Floor {room.floor}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        <span>Up to {room.capacity} guests</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Bed className="h-3 w-3" />
                        <span>{room.type}</span>
                      </div>
                      {room.pricePerNight && (
                        <p className="text-[12px] font-semibold text-foreground mt-1">
                          ${room.pricePerNight}<span className="text-muted-foreground font-normal">/night</span>
                        </p>
                      )}
                    </div>
                    {room.amenities && room.amenities.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {room.amenities.slice(0, 2).map((amenity) => (
                          <span key={amenity} className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            {amenity}
                          </span>
                        ))}
                        {room.amenities.length > 2 && (
                          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                            +{room.amenities.length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/30">
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Room</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Status</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Type</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Floor</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Capacity</th>
                      <th className="text-left font-medium text-muted-foreground px-3 py-2">Rate</th>
                      {canManageTables && <th className="text-left font-medium text-muted-foreground px-3 py-2">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRooms.map((room) => (
                      <tr key={room.id} className="border-b border-border last:border-0 cursor-pointer hover:bg-accent/40 transition-colors" onClick={() => setDetailRoom(room)}>
                        <td className="px-3 py-2.5">
                          <div>
                            <span className="font-medium text-foreground">Room {room.number}</span>
                            {room.name && <p className="text-[11px] text-muted-foreground">{room.name}</p>}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                            room.status === 'available' ? 'bg-green-50 text-green-700' :
                            room.status === 'occupied' ? 'bg-red-50 text-red-700' :
                            room.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                            room.status === 'maintenance' ? 'bg-orange-50 text-orange-700' :
                            'bg-gray-50 text-gray-700'
                          }`}>
                            {room.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">{room.type}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">Floor {room.floor}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{room.capacity} guests</td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {room.pricePerNight ? `${room.pricePerNight.toLocaleString()}/=
                          ` : "—"}
                        </td>
                        {canManageTables && (
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-0.5">
                              <button
                                onClick={(e) => { e.stopPropagation(); setEditRoom(room); }}
                                className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                                title="Edit room"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: "room", id: room.id, label: room.number }); }}
                                className="h-6 w-6 flex items-center justify-center rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                title="Delete room"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Table Dialog */}
      {(showAdd || editTable) && canManageTables && (
        <AddTableDialog
          onClose={() => { setShowAdd(false); setEditTable(null); }}
          addTable={addTable}
          updateTable={updateTable}
          editTable={editTable}
          tables={tables}
          tenantId={currentTenant.id}
          onZoneLimitHit={() => { 
            setShowAdd(false); setEditTable(null);
            setUpgrade({ limit: "zones", action: "create more zones" }); 
          }}
        />
      )}

      {/* Add / Edit Room Dialog */}
      {(showAddRoom || editRoom) && canManageTables && (
        <AddRoomDialog
          onClose={() => { setShowAddRoom(false); setEditRoom(null); }}
          addRoom={addRoom}
          onUpdateRoom={updateRoom}
          editRoom={editRoom ?? undefined}
          onFloorLimitHit={() => { 
            setShowAddRoom(false); setEditRoom(null);
            setUpgrade({ limit: "zones", action: "create more zones for floors" }); 
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
          <div className="w-full max-w-sm bg-background border border-border rounded-xl shadow-lg p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </div>
              <div>
                <h2 className="text-sm font-medium text-foreground">Delete {deleteTarget.type === "table" ? "Table" : "Room"}</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">
                  Are you sure you want to delete {deleteTarget.type === "table" ? "Table" : "Room"} {deleteTarget.label}? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteTarget(null)} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                Cancel
              </button>
              <button onClick={handleDeleteConfirm} className="h-8 px-3 rounded-md text-[13px] font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Table Detail Sheet */}
      <Sheet open={!!detailTable} onOpenChange={(open) => { if (!open) setDetailTable(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0">
          {detailTable && (
            <div className="flex flex-col min-h-full">
              <div className="px-5 pt-5 pb-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5">T{detailTable.number}</span>
                    <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                      detailTable.status === 'available' ? 'bg-green-50 text-green-700' :
                      detailTable.status === 'occupied' ? 'bg-red-50 text-red-700' :
                      detailTable.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                      'bg-gray-50 text-gray-700'
                    }`}>
                      {detailTable.status}
                    </span>
                  </div>
                  <SheetClose className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </SheetClose>
                </div>
                <h2 className="text-lg font-medium text-foreground mt-2">Table {detailTable.number}</h2>
                <p className="text-[13px] text-muted-foreground mt-0.5">
                  {detailTable.zone} · {detailTable.seats} seats · {getOpenTabsForTable(detailTable.id).length} open tab{getOpenTabsForTable(detailTable.id).length !== 1 ? 's' : ''}
                </p>
              </div>

              <div className="flex-1 px-5 py-4 space-y-5">
                {/* Status Section */}
                {canManageTables && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <h4 className="text-[13px] font-medium text-foreground">Status</h4>
                      <span className="text-[11px] text-muted-foreground">(auto when tabs open)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(["available", "occupied", "reserved", "cleaning"] as TableStatus[]).map((status) => {
                        const isActive = detailTable.status === status;
                        const isOccupied = status === 'occupied';
                        return (
                          <button
                            key={status}
                            onClick={() => handleTableStatusUpdate(detailTable.id, status)}
                            disabled={isStatusUpdating || isActive}
                            className={`h-8 rounded-md text-[12px] font-medium transition-colors ${
                              isActive
                                ? isOccupied
                                  ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300 cursor-default'
                                  : 'bg-foreground text-background cursor-default'
                                : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1.5">Close all tabs to free this table.</p>
                  </div>
                )}

                {/* Open Tabs Section */}
                {(() => {
                  const openTabs = getOpenTabsForTable(detailTable.id);

                  return (
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-[13px] font-medium text-foreground">Open tabs</h4>
                        {canManageTables && (
                          <button
                            onClick={() => {
                              if (!withinLimit("tables", tables.length)) {
                                setUpgrade({ limit: "tables", action: "open more tabs" });
                                return;
                              }
                              openWalkInTab(detailTable, 1);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium h-6 px-2 rounded border border-border hover:bg-accent transition-colors"
                          >
                            <Plus className="h-3 w-3" /> Walk-in tab
                          </button>
                        )}
                      </div>

                      {openTabs.length === 0 ? (
                        <div className="text-center py-8 border border-dashed border-border rounded-lg">
                          <Utensils className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                          <p className="text-[13px] text-muted-foreground">No open tabs</p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">Open a walk-in tab to get started</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {openTabs.map((tab) => {
                            const tabOrders = getOrdersForTab(tab.id);
                            const total = tabOrders.reduce((sum, o) => sum + o.total, 0);
                            const drinkCount = tabOrders.reduce((sum, o) => sum + o.items.filter((i) => (i as any).isDrink || (i as any).type === 'drink').length, 0);
                            const siblingTabs = openTabs.filter((t) => t.id !== tab.id);
                            const idleMin = Math.floor((Date.now() - new Date(tab.openedAt).getTime()) / 60000);
                            const stale = idleMin >= 45;
                            const openedTime = new Date(tab.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                            const idleStr = idleMin < 60 ? `${idleMin}m` : `${Math.floor(idleMin / 60)}h${idleMin % 60}m`;

                            return (
                              <div key={tab.id} className={`border rounded-lg p-3 space-y-2.5 ${stale ? "border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20" : "border-border"}`}>
                                <div className="flex items-start justify-between">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-foreground">
                                      T{tab.tableNumber}{tab.letter ? `·${tab.letter}` : ""}
                                      {tab.partySize ? <span className="text-muted-foreground font-normal"> · {tab.partySize} ppl</span> : null}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                      opened {openedTime} · idle {idleStr}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0 ml-3">
                                    <p className="text-base font-semibold text-foreground tabular-nums">{formatPrice(total)}</p>
                                    <p className="text-[10px] text-muted-foreground">{drinkCount} drink{drinkCount === 1 ? "" : "s"} · {tabOrders.length} order{tabOrders.length === 1 ? "" : "s"}</p>
                                  </div>
                                </div>

                                {stale && (
                                  <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                                    <AlertTriangle className="h-3 w-3 shrink-0" /> No activity for 45+ min — possible walkout
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <button
                                    onClick={() => setMoveTabTarget({ tab, sourceTable: detailTable })}
                                    className="flex-1 h-7 rounded text-[11px] font-medium border border-border bg-background hover:bg-accent transition-colors inline-flex items-center justify-center gap-1"
                                  >
                                    <Move className="h-3 w-3" /> Move
                                  </button>
                                  {siblingTabs.length > 0 && (
                                    <button
                                      onClick={() => setMergeTabSource({ tab, siblingTabs })}
                                      className="flex-1 h-7 rounded text-[11px] font-medium border border-border bg-background hover:bg-accent transition-colors inline-flex items-center justify-center gap-1"
                                    >
                                      <Merge className="h-3 w-3" /> Merge
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleTabClose(tab)}
                                    className="flex-1 h-7 rounded text-[11px] font-medium bg-green-600 text-white hover:bg-green-700 transition-colors inline-flex items-center justify-center gap-1"
                                  >
                                    <Ban className="h-3 w-3" /> Close
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {canManageTables && (
                  <div className="pt-2">
                    <button
                      onClick={() => { setDeleteTarget({ type: "table", id: detailTable.id, label: String(detailTable.number) }); setDetailTable(null); }}
                      className="w-full h-8 rounded-md text-[12px] font-medium border border-border bg-background text-destructive hover:bg-destructive/5 transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="h-3 w-3" /> Remove table
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Room Detail Sheet */}
      <Sheet open={!!detailRoom} onOpenChange={(open) => { if (!open) setDetailRoom(null); }}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0">
          {detailRoom && (
            <div className="flex flex-col h-full">
              <div className="px-5 pt-5 pb-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5">R{detailRoom.number}</span>
                    <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                      detailRoom.status === 'available' ? 'bg-green-50 text-green-700' :
                      detailRoom.status === 'occupied' ? 'bg-red-50 text-red-700' :
                      detailRoom.status === 'reserved' ? 'bg-yellow-50 text-yellow-700' :
                      detailRoom.status === 'maintenance' ? 'bg-orange-50 text-orange-700' :
                      'bg-gray-50 text-gray-700'
                    }`}>
                      {detailRoom.status.replace('_', ' ')}
                    </span>
                  </div>
                  <SheetClose className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </SheetClose>
                </div>
                <h2 className="text-lg font-medium text-foreground mt-2">Room {detailRoom.number}</h2>
                {detailRoom.name && (
                  <p className="text-[13px] text-muted-foreground">{detailRoom.name}</p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                <div className="grid grid-cols-2 gap-px bg-border rounded-lg overflow-hidden">
                  {[
                    { label: "Floor", value: String(detailRoom.floor) },
                    { label: "Capacity", value: `Up to ${detailRoom.capacity} guests` },
                    { label: "Type", value: detailRoom.type },
                    ...(detailRoom.pricePerNight ? [{ label: "Rate", value: `${detailRoom.pricePerNight.toLocaleString()}/night` }] : []),
                  ].map((f) => (
                    <div key={f.label} className="bg-card px-3 py-2.5">
                      <p className="text-[11px] text-muted-foreground">{f.label}</p>
                      <p className="text-[13px] font-medium text-foreground mt-0.5">{f.value}</p>
                    </div>
                  ))}
                </div>

                {detailRoom.description && (
                  <div>
                    <h4 className="text-[13px] font-medium text-foreground mb-1">Description</h4>
                    <p className="text-[13px] text-muted-foreground leading-relaxed">{detailRoom.description}</p>
                  </div>
                )}

                {detailRoom.amenities && detailRoom.amenities.length > 0 && (
                  <div>
                    <h4 className="text-[13px] font-medium text-foreground mb-2">Amenities</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {detailRoom.amenities.map((amenity) => (
                        <span key={amenity} className="text-[11px] text-muted-foreground bg-muted px-2 py-1 rounded">
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {canManageTables && (
                  <>
                    <div className="pt-3 border-t border-border">
                      <h4 className="text-[13px] font-medium text-foreground mb-2.5">Status</h4>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(["available", "occupied", "reserved", "maintenance", "out_of_order"] as RoomStatus[]).map((status) => {
                          const isActive = detailRoom.status === status;
                          return (
                            <button
                              key={status}
                              onClick={() => handleRoomStatusUpdate(detailRoom.id, status)}
                              disabled={isStatusUpdating || isActive}
                              className={`h-8 rounded-md text-[12px] font-medium transition-colors ${
                                isActive
                                  ? 'bg-foreground text-background cursor-default'
                                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                              }`}
                            >
                              {status.replace('_', ' ')}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        onClick={() => { setEditRoom(detailRoom); setDetailRoom(null); }}
                        className="flex-1 h-8 rounded-md text-[12px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors inline-flex items-center justify-center gap-1.5"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        onClick={() => { setDeleteTarget({ type: "room", id: detailRoom.id, label: detailRoom.number }); setDetailRoom(null); }}
                        className="flex-1 h-8 rounded-md text-[12px] font-medium bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors inline-flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Move Tab Modal */}
      {moveTabTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => { setMoveTabTarget(null); setMoveTargetId(""); }}>
          <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">Move tab T{moveTabTarget.tab.tableNumber}{moveTabTarget.tab.letter ? `·${moveTabTarget.tab.letter}` : ""}</h2>
              <button onClick={() => { setMoveTabTarget(null); setMoveTargetId(""); }} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground mb-3">Pick a destination table. All orders on this tab will follow.</p>
              <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                {tables.filter((t) => t.id !== moveTabTarget.sourceTable.id && t.status !== "cleaning").map((t) => {
                  const occ = getOpenTabsForTable(t.id).length;
                  const selected = moveTargetId === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setMoveTargetId(t.id)}
                      className={`p-2.5 rounded-lg border-2 text-center transition ${
                        selected ? "border-foreground bg-accent" : "border-border hover:bg-accent/50"
                      }`}
                    >
                      <p className="text-base font-bold text-foreground">{t.number}</p>
                      <p className="text-[10px] text-muted-foreground">{t.zone} · {t.seats}p</p>
                      {occ > 0 && <p className="text-[10px] text-foreground mt-0.5">{occ} tab{occ > 1 ? "s" : ""}</p>}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 pb-4 pt-1">
              <button onClick={() => { setMoveTabTarget(null); setMoveTargetId(""); }} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background hover:bg-accent transition-colors">
                Cancel
              </button>
              <button
                disabled={!moveTargetId}
                onClick={() => handleTabMove(moveTabTarget.tab.id, moveTargetId)}
                className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Move className="h-3.5 w-3.5" /> Move tab
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Merge Tab Modal */}
      {mergeTabSource && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => { setMergeTabSource(null); setMergeTargetId(""); }}>
          <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">Merge tab T{mergeTabSource.tab.tableNumber}{mergeTabSource.tab.letter ? `·${mergeTabSource.tab.letter}` : ""}</h2>
              <button onClick={() => { setMergeTabSource(null); setMergeTargetId(""); }} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground mb-3">All orders from this tab will be moved into the target tab. This tab will be closed.</p>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {mergeTabSource.siblingTabs.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">No other open tabs to merge into.</p>
                ) : (
                  mergeTabSource.siblingTabs.map((st) => {
                    const selected = mergeTargetId === st.id;
                    return (
                      <button
                        key={st.id}
                        onClick={() => setMergeTargetId(st.id)}
                        className={`w-full text-left p-3 rounded-lg border-2 transition ${
                          selected ? "border-foreground bg-accent" : "border-border hover:bg-accent/50"
                        }`}
                      >
                        <p className="text-sm font-semibold text-foreground">
                          T{st.tableNumber}{st.letter ? `·${st.letter}` : ""}
                          {st.partySize ? <span className="text-muted-foreground font-normal"> · {st.partySize}p</span> : null}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          opened {new Date(st.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {st.customerName ? <span> · {st.customerName}</span> : null}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 pb-4 pt-1">
              <button onClick={() => { setMergeTabSource(null); setMergeTargetId(""); }} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background hover:bg-accent transition-colors">
                Cancel
              </button>
              <button
                disabled={!mergeTargetId}
                onClick={() => handleTabMerge(mergeTabSource.tab.id, mergeTargetId)}
                className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <Merge className="h-3.5 w-3.5" /> Merge
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Prompt */}
      <UpgradePrompt
        open={!!upgrade}
        onClose={() => setUpgrade(null)}
        attemptedAction={upgrade?.action ?? ""}
        limit={upgrade?.limit ?? "tables"}
      />
    </div>
  );
}

function AddTableDialog({ 
  onClose, 
  addTable, 
  updateTable,
  editTable,
  tables,
  tenantId,
  onZoneLimitHit 
}: { 
  onClose: () => void; 
  addTable: (tableData: Omit<BarTable, 'id'>) => Promise<BarTable | undefined>; 
  updateTable?: (tableId: string, updates: Partial<BarTable>) => Promise<BarTable | undefined>;
  editTable?: BarTable | null;
  tables: BarTable[];
  tenantId: string;
  onZoneLimitHit?: () => void 
}) {
  const { withinLimit } = useSubscription();
  const isEditing = !!editTable;

  const knownZones = useMemo(() => Array.from(
    new Set<string>([
      "Indoor", "Outdoor", "VIP", "Bar",
      ...tables.map((t) => t.zone),
    ])
  ), [tables]);

  const existingNumbers = useMemo(() => new Set(tables.map((t) => t.number)), [tables]);
  const localNextNumber = useMemo(() => {
    let n = 1;
    while (existingNumbers.has(n)) n++;
    return n;
  }, [existingNumbers]);

  const [number, setNumber] = useState(editTable?.number ?? localNextNumber);

  useEffect(() => {
    if (!isEditing) {
      TablesService.getNextAvailableNumber(tenantId).then(setNumber).catch(() => {});
    }
  }, [tenantId, isEditing]);

  const [seats, setSeats] = useState(editTable?.seats ?? 4);
  const [zone, setZone] = useState<string>(editTable?.zone ?? knownZones[0] ?? "Indoor");
  const [customZone, setCustomZone] = useState("");
  const [shape, setShape] = useState<"round" | "square">(editTable?.shape ?? "round");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const finalZone = zone === "__custom__" ? customZone.trim() : zone;

  const handleSubmit = async () => {
    if (!finalZone || isSubmitting) return;

    if (isEditing && updateTable && editTable) {
      setIsSubmitting(true);
      try {
        await updateTable(editTable.id, { 
          number, seats, zone: finalZone, shape,
        });
        toast.success(`Table ${number} updated`);
        onClose();
      } catch (error) {
        console.error('Failed to update table:', error);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    
    if (existingNumbers.has(number)) {
      toast.error(`Table ${number} already exists. Choose a different number.`);
      return;
    }
    
    const existingZones = new Set(tables.map((t) => t.zone));
    const isNewZone = !existingZones.has(finalZone);
    
    if (isNewZone && !withinLimit("zones", existingZones.size)) {
      onZoneLimitHit?.();
      return;
    }
    
    setIsSubmitting(true);
    try {
      await addTable({ 
        tenantId: tenantId,
        number, 
        seats, 
        zone: finalZone, 
        shape, 
        status: "available" as TableStatus, 
        x: 50, 
        y: 50 
      });
      onClose();
    } catch (error) {
      console.error('Failed to add table:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-background border border-border rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
          <h2 className="text-sm font-medium text-foreground">{isEditing ? "Edit Table" : "Add Table"}</h2>
          <button onClick={onClose} disabled={isSubmitting} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        
        <div className="px-5 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">Table number</label>
              <input
                type="number"
                value={number}
                onChange={(e) => setNumber(+e.target.value)}
                disabled={isSubmitting}
                className="w-full h-8 mt-1 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">Seats</label>
              <input
                type="number"
                value={seats}
                onChange={(e) => setSeats(+e.target.value)}
                disabled={isSubmitting}
                className="w-full h-8 mt-1 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
              />
            </div>
            <div className="col-span-2">
              <label className="text-[11px] font-medium text-muted-foreground">Zone / area</label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                disabled={isSubmitting}
                className="w-full h-8 mt-1 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
              >
                {knownZones.map((z) => <option key={z} value={z}>{z}</option>)}
                <option value="__custom__">+ New zone…</option>
              </select>
              {zone === "__custom__" && (
                <input
                  className="w-full h-8 mt-1.5 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
                  placeholder="Rooftop · Garden · Lounge · Smoking…"
                  value={customZone}
                  onChange={(e) => setCustomZone(e.target.value)}
                  disabled={isSubmitting}
                  autoFocus
                />
              )}
            </div>
            <div className="col-span-2">
              <label className="text-[11px] font-medium text-muted-foreground">Shape</label>
              <select
                value={shape}
                onChange={(e) => setShape(e.target.value as "round" | "square")}
                disabled={isSubmitting}
                className="w-full h-8 mt-1 rounded-md border border-border bg-transparent px-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ring transition-shadow"
              >
                <option value="round">Round</option>
                <option value="square">Square</option>
              </select>
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-end gap-2 px-5 pb-4 pt-1">
          <button onClick={onClose} disabled={isSubmitting} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background text-foreground hover:bg-secondary transition-colors">
            Cancel
          </button>
          <button
            disabled={!finalZone || isSubmitting}
            onClick={handleSubmit}
            className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40"
          >
            {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Add Table"}
          </button>
        </div>
      </div>
    </div>
  );
}