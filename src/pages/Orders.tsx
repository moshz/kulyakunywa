import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useRealTimeOrders } from "@/hooks/use-real-time-orders";
import { useRooms } from "@/hooks/use-rooms";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Order, OrderStatus, BarTable, TableTab } from "@/types/bar";
import { supabase } from "@/utils/supabase";
import {
  Clock, Check, X, ChefHat, Inbox, BellRing, ChevronDown, ChevronUp,
  Printer, Sparkles, Divide, Droplet, Receipt as ReceiptIcon, MapPin,
  ArrowRightLeft, RefreshCw, MessageSquare, Loader2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNewOrderAlerts } from "@/hooks/use-new-order-alerts";
import { printThermalTicket, printSplitBills } from "@/lib/print-thermal";
import { toast } from "sonner";
import { useDeferredAction } from "@/hooks/use-deferred-action";
import { useInitialLoad } from "@/hooks/use-initial-load";
import { OrdersColumnsSkeleton } from "@/components/skeletons/OrdersSkeleton";
import { MoveTabPickerDialog } from "@/components/move-tab/MoveTabPickerDialog";
import { TabsService } from "@/services/tabs";
import { ServedOrdersPanel } from "@/components/orders/ServedOrdersPanel";
import { ScrollArea } from "@/components/ui/scroll-area";

const COLUMNS: { status: OrderStatus; label: string; icon: any; color: string }[] = [
  { status: "new", label: "New", icon: Inbox, color: "text-primary border-primary/30 bg-primary/5" },
  { status: "preparing", label: "Preparing", icon: ChefHat, color: "text-warning border-warning/30 bg-warning/5" },
  { status: "served", label: "Served", icon: Check, color: "text-success border-success/30 bg-success/5" },
];

const COLLAPSED_ITEM_LIMIT = 3;

export default function Orders() {
  const {
    formatPrice, serviceRequests,
    resolveServiceRequest, acknowledgeServiceRequest, getTabById, venueProfile,
    tables, moveTab,
  } = useBar();
  
  const { currentTenant } = useTenant();
  const { hasFeature } = useSubscription();
  const { rooms } = useRooms();
  const canSplitBillPrint = hasFeature("split_bill_print");

  // Use real-time orders from database
  const {
    orders,
    loading: ordersLoading,
    error: ordersError,
    updateOrderStatus,
    refreshOrders,
  } = useRealTimeOrders({
    tenantId: currentTenant?.id || '',
    enabled: !!currentTenant?.id,
  });

  const { unseen, markSeen, recentAdditionTabIds } = useNewOrderAlerts();

  // Persist zone filter across reloads (per-attendant section assignment)
  const [zoneFilter, setZoneFilter] = useState<string>(() => {
    if (typeof window === "undefined") return "All";
    return localStorage.getItem("bar-os:orders-zone") || "All";
  });
  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("bar-os:orders-zone", zoneFilter);
  }, [zoneFilter]);

  const zones = useMemo(
    () => {
      const tableZones = Array.from(new Set(tables.map((t) => t.zone)));
      return rooms.length > 0 ? ["All", ...tableZones, "Rooms"] : ["All", ...tableZones];
    },
    [tables, rooms]
  );

  // Map tableId -> zone for fast filtering
  const tableZoneById = useMemo(
    () => Object.fromEntries(tables.map((t) => [t.id, t.zone])),
    [tables]
  );

  const orderInZone = (o: Order) => {
    if (zoneFilter === "All") return true;
    if (zoneFilter === "Rooms") return !!o.roomId;
    return tableZoneById[o.tableId] === zoneFilter;
  };

  const visibleOrders = orders.filter(orderInZone);
  const isRoomFilter = zoneFilter === "Rooms";
  const visiblePending = serviceRequests.filter(
    (r) => !r.resolved && (
      zoneFilter === "All" || 
      (isRoomFilter ? !!getTabById(r.tabId)?.roomNumber : tableZoneById[r.tableId] === zoneFilter)
    )
  );

  const liveOrdersForTab = (tabId: string) => orders.filter((o) => o.tabId === tabId);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [expandAll, setExpandAll] = useState(false);
  const [printedIds, setPrintedIds] = useState<Set<string>>(new Set());
  const [moveTabFor, setMoveTabFor] = useState<TableTab | null>(null);
  const [moveTabBusy, setMoveTabBusy] = useState(false);
  const [processingOrders, setProcessingOrders] = useState<Set<string>>(new Set());
  const [confirmUndo, setConfirmUndo] = useState<string | null>(null);
  const initialLoading = useInitialLoad(300);

  // Enhanced status change with immediate visual feedback
  const { run: changeStatus, pending: statusPending } = useDeferredAction(
    async (orderId: string, status: OrderStatus) => {
      if (!currentTenant?.id) return;
      
      // Add to processing set for immediate visual feedback
      setProcessingOrders(prev => new Set(prev).add(orderId));
      
      try {
        // Get current user ID for served_by tracking (only for 'served' status)
        let servedBy: string | undefined;
        if (status === 'served') {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            servedBy = user?.id;
          } catch (error) {
            console.warn('Could not get current user for served_by tracking:', error);
            // Continue without served_by - it's optional
          }
        }
        
        await updateOrderStatus(orderId, status, servedBy);
      } finally {
        // Remove from processing set when done
        setProcessingOrders(prev => {
          const next = new Set(prev);
          next.delete(orderId);
          return next;
        });
      }
    },
    { 
      timeoutAfter: 8000, // Increased timeout for better UX
      slowAfter: 800      // Reduced slow threshold for faster feedback
    }
  );

  // Mark all unseen (in this zone) as seen when staff lands on the orders page
  useEffect(() => {
    const visible = unseen.filter((o) => orderInZone(o));
    if (visible.length > 0) {
      const t = setTimeout(() => markSeen(visible.map((o) => o.id)), 800);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unseen, markSeen, zoneFilter]);

  const toggleExpand = (id: string) =>
    setExpanded((p) => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const ago = (iso: string) => {
    const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
  };

  const tabLabel = (tabId: string, tableNumber: number, roomNumber?: string) => {
    const t = getTabById(tabId);
    if (roomNumber) {
      const time = t ? new Date(t.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      const ppl = t?.partySize ? ` · ${t.partySize}p` : "";
      return `R${roomNumber}${t?.letter ? `·${t.letter}` : ""}${ppl}${time ? ` · ${time}` : ""}`;
    }
    if (!t) return `T${tableNumber}`;
    const time = new Date(t.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const ppl = t.partySize ? ` · ${t.partySize}p` : "";
    return `T${tableNumber}${t.letter ? `·${t.letter}` : ""}${ppl} · ${time}`;
  };

  const handlePrintKitchen = (o: Order) => {
    // Skip kitchen tickets for room charge orders — no food to prepare
    if (o.items.some((i) => i.drinkId?.startsWith('svc-charge-room'))) return;

    const reprint = printedIds.has(o.id);
    const ok = printThermalTicket({
      venue: venueProfile,
      order: o,
      tab: getTabById(o.tabId),
      formatPrice,
      variant: "kitchen",
      watermark: reprint ? "REPRINT" : undefined,
    });
    if (!ok) {
      toast.error("Could not open print window. Allow pop-ups for this site and try again.");
      return;
    }
    setPrintedIds((p) => new Set(p).add(o.id));
  };

  const handlePrintBill = (o: Order) => {
    const liveTab = getTabById(o.tabId);
    const tab: TableTab =
      liveTab ??
      ({
        id: o.tabId,
        tableId: o.tableId,
        tableNumber: o.tableNumber,
        openedAt: o.createdAt,
        partySize: 1,
      } satisfies TableTab);
    if (!liveTab) {
      toast.message("Guest check", {
        description: "Tab is not loaded on this device — printing from this order. Open the tab for full party details.",
      });
    }

    const allTabOrders = liveOrdersForTab(o.tabId);
    const roomChargeOrders = allTabOrders.filter((ord) =>
      ord.items.some((i) => i.drinkId?.startsWith('svc-charge-room'))
    );
    const drinkOrders = allTabOrders.filter((ord) =>
      !ord.items.some((i) => i.drinkId?.startsWith('svc-charge-room'))
    );

    if (roomChargeOrders.length > 0 && drinkOrders.length > 0) {
      // Print room charge receipt (all room charge orders combined)
      const rcOk = printThermalTicket({
        venue: venueProfile,
        order: roomChargeOrders[0],
        tab,
        tabOrders: roomChargeOrders,
        formatPrice,
        variant: "bill",
      });
      // Print drinks receipt separately
      const drinksOk = printThermalTicket({
        venue: venueProfile,
        order: drinkOrders[0],
        tab,
        tabOrders: drinkOrders,
        formatPrice,
        variant: "bill",
      });
      if (!rcOk && !drinksOk) {
        toast.error("Could not open print window. Allow pop-ups for this site and try again.");
      }
    } else {
      const ok = printThermalTicket({
        venue: venueProfile,
        order: o,
        tab,
        tabOrders: allTabOrders,
        formatPrice,
        variant: "bill",
      });
      if (!ok) {
        toast.error("Could not open print window. Allow pop-ups for this site and try again.");
      }
    }
  };

  /** Same destination rules as customer self-service move (reserved/cleaning excluded). */
  const moveTabDestinationFilter = useCallback(
    (t: BarTable) => t.status !== "reserved" && t.status !== "cleaning",
    []
  );

  const handleMoveTabConfirm = useCallback(
    async (newTableId: string) => {
      if (!currentTenant?.id || !moveTabFor) {
        toast.error("Unable to move tab. Please try again.");
        return;
      }

      const dest = tables.find((t) => t.id === newTableId);
      if (!dest) {
        toast.error("That table is not available.");
        return;
      }

      setMoveTabBusy(true);
      try {
        const tab = await TabsService.getOpenTabById(currentTenant.id, moveTabFor.id);
        if (!tab) {
          toast.error(
            "This tab is no longer open. It may have been closed — refresh the page."
          );
          setMoveTabFor(null);
          return;
        }

        if (tab.tableId === newTableId) {
          toast.info("Tab is already on this table.");
          setMoveTabFor(null);
          return;
        }

        await TabsService.moveTabToTable(currentTenant.id, tab.id, newTableId, dest.number);
        moveTab(moveTabFor.id, newTableId);
        toast.success(`Tab moved to Table ${dest.number}. Live orders will update automatically.`);
        setMoveTabFor(null);
      } catch (err) {
        console.error("Error moving tab:", err);
        toast.error(
          err instanceof Error
            ? err.message
            : "Failed to move tab. Please try again or ask staff for help."
        );
      } finally {
        setMoveTabBusy(false);
      }
    },
    [currentTenant?.id, moveTabFor, tables, moveTab]
  );

  if (moveTabBusy) {
    return (
      <div className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4 px-4 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="text-lg text-muted-foreground">Moving tab to new table…</span>
          <p className="max-w-md text-sm text-muted-foreground">
            Updating the database so orders and requests stay in sync for staff and guests.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Live Orders</h1>
          <p className="text-sm text-muted-foreground">
            Tap a ticket to expand · print to thermal printer
            {zoneFilter !== "All" && <span className="ml-2 text-primary font-medium">· filtered to {zoneFilter}</span>}
            {ordersError && <span className="ml-2 text-destructive">· {ordersError}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ordersError && (
            <Button variant="outline" size="sm" onClick={refreshOrders} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setExpandAll((v) => !v);
              setExpanded(expandAll ? new Set() : new Set(visibleOrders.map((o) => o.id)));
            }}
          >
            {expandAll ? <><ChevronUp className="h-4 w-4 mr-1" /> Collapse all</> : <><ChevronDown className="h-4 w-4 mr-1" /> Expand all</>}
          </Button>
        </div>
      </div>

      {/* Zone switcher — staff sees only orders for their assigned area */}
      <div className="flex items-center gap-2 flex-wrap">
        <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="text-xs text-muted-foreground mr-1">Zone:</span>
        {zones.map((z) => {
          const count = z === "All"
            ? orders.length
            : z === "Rooms"
            ? orders.filter((o) => o.roomId).length
            : orders.filter((o) => tableZoneById[o.tableId] === z).length;
          const active = zoneFilter === z;
          return (
            <button
              key={z}
              onClick={() => setZoneFilter(z)}
              className={`px-3 py-1.5 text-xs rounded-full border transition-colors flex items-center gap-1.5 ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {z}
              <span className={`text-[10px] tabular-nums ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {visiblePending.length > 0 && (
        <Card className="p-4 border-warning/30 bg-warning/5">
          <div className="flex items-center gap-2 mb-3">
            <BellRing className="h-4 w-4 text-warning" />
            <p className="text-sm font-semibold text-foreground">{visiblePending.length} service request{visiblePending.length > 1 ? "s" : ""}</p>
          </div>
          <ScrollArea className="max-h-[min(28vh,220px)]">
          <div className="flex gap-2 flex-wrap pr-2">
            {visiblePending.map((r) => {
              const isSplit = r.type === "bill" && !!r.split;
              const isCharged = !!r.chargedAmount && r.chargedAmount > 0;
              const tab = getTabById(r.tabId);
              return (
                <div
                  key={r.id}
                  className="inline-flex items-stretch rounded-full bg-background border border-warning/40 overflow-hidden text-xs"
                >
                  <span className="px-3 py-1.5 flex items-center gap-1.5 text-foreground">
                    <span className="font-semibold">
                    {tab?.roomNumber ? `R${tab.roomNumber}` : `T${r.tableNumber}`}
                    {tab?.letter ? `·${tab.letter}` : ""}
                  </span>
                    <span className="text-muted-foreground">·</span>
                    {r.type === "bill" ? (
                      <span className="flex items-center gap-1">
                        <ReceiptIcon className="h-3 w-3" />
                        {isSplit ? `Split bill ÷ ${r.split!.people}` : "Wants bill"}
                      </span>
                    ) : r.type === "water" ? (
                      <span className="flex items-center gap-1">
                        <Droplet className="h-3 w-3" /> 
                        {/* Extract quantity from note if available */}
                        {r.note?.match(/(\d+) bottle/) ? 
                          r.note.replace('Customer requested ', '').replace(' of water', '') : 
                          'Water'
                        }
                        {isCharged ? ` (${formatPrice(r.chargedAmount!)})` : ""}
                      </span>
                    ) : (
                      <span>Calling waiter</span>
                    )}
                  </span>
                  {isSplit && tab && canSplitBillPrint && (
                    <button
                      onClick={() => {
                        printSplitBills({
                          venue: venueProfile,
                          tab,
                          tabOrders: liveOrdersForTab(tab.id),
                          formatPrice,
                          split: r.split!,
                        });
                        toast.success(`Printing ${r.split!.people} split bills`);
                      }}
                      className="px-2.5 flex items-center gap-1 bg-warning/15 text-warning border-l border-warning/40 hover:bg-warning/25"
                      title="Print split bills"
                    >
                      <Divide className="h-3 w-3" /> Print ×{r.split!.people}
                    </button>
                  )}
                  {!r.acknowledgedAt && (
                    <button
                      onClick={() => {
                        acknowledgeServiceRequest(r.id);
                        toast.success("Request acknowledged");
                      }}
                      className="px-2.5 flex items-center bg-blue-50 border-l border-warning/40 hover:bg-blue-100 text-blue-600 font-semibold"
                      title="Acknowledge request"
                    >
                      👀
                    </button>
                  )}
                  <button
                    onClick={() => {
                      resolveServiceRequest(r.id);
                      toast.success("Request completed");
                    }}
                    className="px-2.5 flex items-center bg-background border-l border-warning/40 hover:bg-warning/10 text-success font-semibold"
                    title="Mark resolved"
                  >
                    ✓
                  </button>
                </div>
              );
            })}
          </div>
          </ScrollArea>
        </Card>
      )}

      {initialLoading || ordersLoading ? (
        <OrdersColumnsSkeleton />
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {COLUMNS.map((col) => {
          const colOrders = visibleOrders.filter((o) => o.status === col.status);
          return (
            <div key={col.status} className="space-y-3">
              <div className={`flex items-center justify-between p-3 rounded-lg border ${col.color}`}>
                <div className="flex items-center gap-2">
                  <col.icon className="h-4 w-4" />
                  <span className="text-sm font-semibold">{col.label}</span>
                </div>
                <span className="text-xs font-semibold">{colOrders.length}</span>
              </div>
              <div className={col.status === "served" ? "min-h-[200px]" : "space-y-2 min-h-[200px]"}>
                {colOrders.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No orders here
                  </div>
                ) : col.status === "served" ? (
                  <ServedOrdersPanel
                    orders={colOrders}
                    formatPrice={formatPrice}
                    tabLabel={tabLabel}
                    processingIds={processingOrders}
                    statusPending={statusPending}
                    onUndo={(id) => setConfirmUndo(id)}
                    onPrintBill={handlePrintBill}
                  />
                ) : (
                  colOrders.map((o) => {
                    const isOpen = expanded.has(o.id);
                    const isAddition = recentAdditionTabIds.has(o.tabId);
                    const isUnseen = unseen.some((u) => u.id === o.id);
                    const hasSpecialRequests = o.items.some(item => item.notes && item.notes.trim().length > 0);
                    const itemsToShow = isOpen ? o.items : o.items.slice(0, COLLAPSED_ITEM_LIMIT);
                    const hiddenCount = o.items.length - itemsToShow.length;
                    const totalQty = o.items.reduce((s, i) => s + i.quantity, 0);
                    return (
                      <Card
                        key={o.id}
                        className={`p-3 space-y-2 transition-all ${
                          processingOrders.has(o.id)
                            ? "ring-2 ring-blue-400 shadow-md opacity-75"
                            : isUnseen
                            ? "ring-2 ring-primary shadow-md"
                            : isAddition && col.status === "new"
                            ? "ring-1 ring-warning/60"
                            : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-semibold text-foreground">{tabLabel(o.tabId, o.tableNumber, o.roomNumber)}</span>
                              {hasSpecialRequests && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 font-bold uppercase flex items-center gap-1">
                                  <MessageSquare className="h-2.5 w-2.5" /> Special requests
                                </span>
                              )}
                              {isAddition && col.status === "new" && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-warning/15 text-warning font-bold uppercase flex items-center gap-1">
                                  <Sparkles className="h-2.5 w-2.5" /> Added to tab
                                </span>
                              )}
                              {isUnseen && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground font-bold uppercase animate-pulse">
                                  NEW
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Clock className="h-2.5 w-2.5" /> {ago(o.createdAt)} · {totalQty} item{totalQty === 1 ? "" : "s"}
                            </p>
                            {o.customerName && <p className="text-[11px] text-muted-foreground">{o.customerName}</p>}
                          </div>
                          <p className="text-sm font-semibold text-foreground shrink-0">{formatPrice(o.total)}</p>
                        </div>

                        <div className="space-y-0.5">
                          {itemsToShow.map((i, idx) => (
                            <div key={idx} className="text-xs text-foreground">
                              <div className="flex justify-between gap-2">
                                <span className="truncate"><span className="font-semibold">{i.quantity}×</span> {i.name}</span>
                                <span className="text-muted-foreground shrink-0">{formatPrice(i.price * i.quantity)}</span>
                              </div>
                              {i.notes && (
                                <div className="ml-4 mt-0.5 p-1.5 bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded text-[10px] text-orange-700 dark:text-orange-300">
                                  <span className="font-medium">Special request:</span> {i.notes}
                                </div>
                              )}
                            </div>
                          ))}
                          {hiddenCount > 0 && (
                            <button
                              onClick={() => toggleExpand(o.id)}
                              className="text-[11px] text-primary hover:underline flex items-center gap-1 pt-0.5"
                            >
                              <ChevronDown className="h-3 w-3" /> Show {hiddenCount} more item{hiddenCount === 1 ? "" : "s"}
                            </button>
                          )}
                          {isOpen && o.items.length > COLLAPSED_ITEM_LIMIT && (
                            <button
                              onClick={() => toggleExpand(o.id)}
                              className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 pt-0.5"
                            >
                              <ChevronUp className="h-3 w-3" /> Collapse
                            </button>
                          )}
                        </div>

                        <div className="flex gap-1 pt-1 flex-wrap">
                          {col.status === "new" && (
                            <>
                              <Button 
                                size="sm" 
                                className="flex-1 h-7 text-xs min-w-[60px]" 
                                disabled={statusPending || processingOrders.has(o.id)} 
                                onClick={() => changeStatus(o.id, "preparing")}
                              >
                                {processingOrders.has(o.id) ? "Starting..." : statusPending ? "…" : "Start"}
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => handlePrintKitchen(o)} title="Print kitchen ticket">
                                <Printer className="h-3 w-3" />
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => handlePrintBill(o)} title="Print guest check">
                                <span className="text-[10px] font-bold">$</span>
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => { const t = getTabById(o.tabId); if (t) setMoveTabFor(t); }} title="Move tab to another table">
                                <ArrowRightLeft className="h-3 w-3" />
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" disabled={statusPending || processingOrders.has(o.id)} onClick={() => changeStatus(o.id, "cancelled")}>
                                <X className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                          {col.status === "preparing" && (
                            <>
                              <Button 
                                size="sm" 
                                className="flex-1 h-7 text-xs min-w-[60px]" 
                                disabled={statusPending || processingOrders.has(o.id)} 
                                onClick={() => changeStatus(o.id, "served")}
                              >
                                {processingOrders.has(o.id) ? "Serving..." : statusPending ? "…" : "Mark served"}
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => handlePrintKitchen(o)} title="Reprint kitchen ticket">
                                <Printer className="h-3 w-3" />
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => handlePrintBill(o)} title="Print guest check">
                                <span className="text-[10px] font-bold">$</span>
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => { const t = getTabById(o.tabId); if (t) setMoveTabFor(t); }} title="Move tab to another table">
                                <ArrowRightLeft className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                          {col.status === "served" && (
                            <>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="flex-1 h-7 text-xs" 
                                disabled={statusPending || processingOrders.has(o.id)} 
                                onClick={() => setConfirmUndo(o.id)}
                                title="Move back to preparing - order was not actually served yet"
                              >
                                {processingOrders.has(o.id) ? "Moving back..." : statusPending ? "…" : "Back to preparing"}
                              </Button>
                              <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => handlePrintBill(o)} title="Print guest check">
                                <span className="text-[10px] font-bold">$</span>
                              </Button>
                            </>
                          )}
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {confirmUndo && (
        <UndoConfirmDialog
          orderId={confirmUndo}
          order={visibleOrders.find(o => o.id === confirmUndo)}
          formatPrice={formatPrice}
          onClose={() => setConfirmUndo(null)}
          onConfirm={() => {
            changeStatus(confirmUndo, "preparing");
            setConfirmUndo(null);
          }}
        />
      )}

      {moveTabFor && (
        <MoveTabPickerDialog
          open={!!moveTabFor}
          onClose={() => setMoveTabFor(null)}
          onSelectTable={handleMoveTabConfirm}
          tables={tables}
          currentTableId={moveTabFor.tableId}
          fromTableNumber={moveTabFor.tableNumber}
          fromLetter={moveTabFor.letter}
          filterTable={moveTabDestinationFilter}
          isSubmitting={false}
        />
      )}
    </div>
  );
}

function UndoConfirmDialog({
  orderId, order, onClose, onConfirm, formatPrice,
}: {
  orderId: string;
  order?: Order;
  onClose: () => void;
  onConfirm: () => void;
  formatPrice: (price: number) => string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/30 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-card border border-border shadow-xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <RefreshCw className="h-4 w-4" /> Move order back to preparing?
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            This will move the order from "Served" back to "Preparing" status.
          </p>
          {order && (
            <div className="mt-3 p-3 rounded-lg bg-muted/50 border">
              <p className="text-sm font-medium">Table {order.tableNumber}</p>
              <p className="text-xs text-muted-foreground">
                {order.items.length} item{order.items.length !== 1 ? 's' : ''} • {formatPrice(order.total)}
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={onConfirm} className="gap-2">
            <RefreshCw className="h-3 w-3" />
            Move to preparing
          </Button>
        </div>
      </div>
    </div>
  );
}
