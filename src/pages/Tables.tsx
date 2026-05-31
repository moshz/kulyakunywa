import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Users, X, Pencil, Eye, Move, RotateCw, Maximize2, Trash2, Lock, RefreshCw,
  Receipt, ArrowRightLeft, Merge, AlertTriangle, Clock,
} from "lucide-react";
import { BarTable, TableStatus, TableTab } from "@/types/bar";
import { toast } from "sonner";
import { useSubscription } from "@/context/SubscriptionContext";
import { UpgradePrompt } from "@/components/billing/UpgradePrompt";

const statusColor: Record<TableStatus, string> = {
  available: "bg-success/15 text-success border-success/30",
  occupied: "bg-destructive/15 text-destructive border-destructive/30",
  reserved: "bg-warning/15 text-warning border-warning/30",
  cleaning: "bg-muted text-muted-foreground border-border",
};

const statusBg: Record<TableStatus, string> = {
  available: "bg-success/20 border-success/40 text-success",
  occupied: "bg-destructive/20 border-destructive/40 text-destructive",
  reserved: "bg-warning/20 border-warning/40 text-warning",
  cleaning: "bg-muted border-border text-muted-foreground",
};

// Default size in % of canvas
const defaultSize = (seats: number) => ({
  width: seats >= 6 ? 14 : 10,
  height: seats >= 6 ? 18 : 13,
});

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type DragKind = "move" | "resize" | "rotate";

interface DragState {
  id: string;
  kind: DragKind;
  startPointerX: number;
  startPointerY: number;
  startTable: BarTable;
  canvasRect: DOMRect;
}

export default function Tables() {
  const {
    tables, setTableStatus, addTable, updateTable, removeTable,
    getOpenTabsForTable, getOrdersForTab, formatPrice,
    closeTab, moveTab, mergeTabs, openTab, tabs,
  } = useBar();
  const { isManager, currentRole } = useTenant();
  const { withinLimit } = useSubscription();

  const [zoneFilter, setZoneFilter] = useState<string>("All");
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [snap, setSnap] = useState(true);
  const [moveTabFor, setMoveTabFor] = useState<TableTab | null>(null);
  const [mergeTabFor, setMergeTabFor] = useState<TableTab | null>(null);
  const [upgrade, setUpgrade] = useState<null | { limit: "tables" | "zones"; action: string }>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const [dragPreview, setDragPreview] = useState<Record<string, Partial<BarTable>>>({});

  // Re-render every minute so "open since" / inactivity warnings stay fresh
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  const zones = ["All", ...Array.from(new Set(tables.map((t) => t.zone)))];
  const filtered = zoneFilter === "All" ? tables : tables.filter((t) => t.zone === zoneFilter);

  const effStatus = (t: BarTable): TableStatus => {
    if (getOpenTabsForTable(t.id).length > 0) return "occupied";
    if (t.status === "occupied") return "available";
    return t.status;
  };
  const counts = {
    available: tables.filter((t) => effStatus(t) === "available").length,
    occupied: tables.filter((t) => effStatus(t) === "occupied").length,
    reserved: tables.filter((t) => effStatus(t) === "reserved").length,
    cleaning: tables.filter((t) => effStatus(t) === "cleaning").length,
  };

  const selectedTable = tables.find((t) => t.id === selected);
  const selectedTabs = selectedTable ? getOpenTabsForTable(selectedTable.id) : [];

  // Auto-disable edit mode when user loses permission (e.g., switches tenants)
  useEffect(() => {
    if (!isManager && editMode) setEditMode(false);
  }, [isManager, editMode]);

  // ---------- Pointer drag handlers ----------
  const beginDrag = (e: React.PointerEvent, table: BarTable, kind: DragKind) => {
    if (!editMode || !isManager) return;
    e.stopPropagation();
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      id: table.id,
      kind,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startTable: { ...table },
      canvasRect: canvas.getBoundingClientRect(),
    };
    setSelected(table.id);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dxPx = e.clientX - d.startPointerX;
    const dyPx = e.clientY - d.startPointerY;
    const dxPct = (dxPx / d.canvasRect.width) * 100;
    const dyPct = (dyPx / d.canvasRect.height) * 100;
    const t = d.startTable;

    if (d.kind === "move") {
      let nx = t.x + dxPct;
      let ny = t.y + dyPct;
      if (snap) {
        nx = Math.round(nx / 2) * 2; // 2% grid
        ny = Math.round(ny / 2) * 2;
      }
      const next = { x: clamp(nx, 2, 98), y: clamp(ny, 2, 98) };
      setDragPreview((prev) => ({ ...prev, [t.id]: next }));
    } else if (d.kind === "resize") {
      const baseW = t.width ?? defaultSize(t.seats).width;
      const baseH = t.height ?? defaultSize(t.seats).height;
      // resize handle is bottom-right of bounding box -> change size by 2x movement (centered)
      let nw = baseW + dxPct * 2;
      let nh = baseH + dyPct * 2;
      if (snap) {
        nw = Math.round(nw);
        nh = Math.round(nh);
      }
      const next = { width: clamp(nw, 5, 40), height: clamp(nh, 5, 40) };
      setDragPreview((prev) => ({ ...prev, [t.id]: next }));
    } else if (d.kind === "rotate") {
      const cx = (t.x / 100) * d.canvasRect.width;
      const cy = (t.y / 100) * d.canvasRect.height;
      const px = e.clientX - d.canvasRect.left;
      const py = e.clientY - d.canvasRect.top;
      let angle = Math.atan2(py - cy, px - cx) * (180 / Math.PI) + 90; // 0 = up
      if (snap) angle = Math.round(angle / 15) * 15;
      const next = { rotation: ((angle % 360) + 360) % 360 };
      setDragPreview((prev) => ({ ...prev, [t.id]: next }));
    }
  };

  const endDrag = () => {
    const d = dragRef.current;
    if (!d) return;
    const preview = dragPreview[d.id];
    if (preview && Object.keys(preview).length > 0) {
      updateTable(d.id, preview).catch(() => {});
    }
    dragRef.current = null;
    setDragPreview((prev) => {
      const next = { ...prev };
      delete next[d.id];
      return next;
    });
  };

  const resetLayout = () => {
    if (!confirm("Reset positions to a default grid layout?")) return;
    const cols = 4;
    tables.forEach((t, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 14 + col * 24;
      const y = 18 + row * 22;
      updateTable(t.id, { x, y, rotation: 0, width: undefined, height: undefined });
    });
    toast.success("Layout reset");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Tables</h1>
          <p className="text-sm text-muted-foreground">
            Manage your floor in real time
            {!isManager && currentRole && <span className="ml-2 text-xs">· View-only ({currentRole})</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isManager && (
            <Button
              variant={editMode ? "default" : "outline"}
              onClick={() => setEditMode((v) => !v)}
              className="gap-2"
            >
              {editMode ? <><Eye className="h-4 w-4" /> Done editing</> : <><Pencil className="h-4 w-4" /> Edit layout</>}
            </Button>
          )}
          {isManager && editMode && (
            <>
              <Button variant="outline" onClick={resetLayout} className="gap-2">
                <RefreshCw className="h-4 w-4" /> Reset
              </Button>
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground select-none px-2 py-1.5 rounded-md border border-border bg-card cursor-pointer">
                <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} className="accent-primary" />
                Snap to grid
              </label>
            </>
          )}
          {isManager && (
            <Button
              onClick={() => {
                if (!withinLimit("tables", tables.length)) {
                  setUpgrade({ limit: "tables", action: "add more tables" });
                  return;
                }
                setShowAdd(true);
              }}
              className="gap-2"
            >
              <Plus className="h-4 w-4" /> Add Table
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(["available", "occupied", "reserved", "cleaning"] as TableStatus[]).map((s) => (
          <Card key={s} className="p-3 flex items-center gap-3">
            <div className={`h-10 w-10 rounded-lg flex items-center justify-center text-sm font-semibold ${statusColor[s]}`}>
              {counts[s]}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground capitalize">{s}</p>
              <p className="text-xs text-muted-foreground">tables</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {zones.map((z) => (
          <button
            key={z}
            onClick={() => setZoneFilter(z)}
            className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
              zoneFilter === z ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {z}
          </button>
        ))}
      </div>

      {/* Floor plan */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground">Floor plan</h2>
          <p className="text-xs text-muted-foreground">
            {editMode
              ? "Drag to move · corner handle to resize · top handle to rotate"
              : isManager
                ? "Tap a table to manage · enable Edit layout to rearrange"
                : <><Lock className="inline h-3 w-3 mr-1" />Tap to manage. Layout editing is restricted.</>}
          </p>
        </div>

        <div
          ref={canvasRef}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={`relative rounded-xl border-2 overflow-hidden touch-none select-none ${
            editMode
              ? "border-primary/40 bg-primary/5"
              : "border-dashed border-border bg-muted/30"
          }`}
          style={{
            height: 520,
            backgroundImage: editMode
              ? "linear-gradient(to right, hsl(var(--border)/0.3) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border)/0.3) 1px, transparent 1px)"
              : undefined,
            backgroundSize: editMode ? "5% 5%" : undefined,
          }}
        >

          {/* Edit-mode hint */}
          {editMode && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[11px] bg-primary/10 text-primary border border-primary/30 px-2.5 py-1 rounded-full">
              <Move className="h-3 w-3" /> Edit mode — changes save automatically
            </div>
          )}

          {/* Legend */}
          <div className="absolute bottom-3 left-3 flex items-center gap-3 text-[11px] bg-background/80 backdrop-blur px-3 py-1.5 rounded-full border border-border flex-wrap">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-success" /> Available</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-destructive" /> Occupied</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning" /> Reserved</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted-foreground" /> Cleaning</span>
          </div>
        </div>
      </Card>

      {/* Side drawer detail */}
      {selectedTable && !editMode && (
        <>
          <div className="fixed inset-0 bg-foreground/30 backdrop-blur-sm z-40" onClick={() => setSelected(null)} />
          <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[28rem] bg-card border-l border-border shadow-xl overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="p-5 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Table {selectedTable.number}</h2>
                  <p className="text-xs text-muted-foreground">
                    {selectedTable.zone} · {selectedTable.seats} seats · {selectedTabs.length} open tab{selectedTabs.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button onClick={() => setSelected(null)} className="p-1 rounded-md hover:bg-muted">
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Status (auto when tabs open)</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["available", "occupied", "reserved", "cleaning"] as TableStatus[]).map((s) => {
                    const active = effStatus(selectedTable) === s;
                    const disabled = s === "available" && selectedTabs.length > 0;
                    return (
                      <button
                        key={s}
                        disabled={disabled}
                        onClick={() => setTableStatus(selectedTable.id, s)}
                        className={`px-3 py-2 text-xs rounded-lg border capitalize transition-colors ${
                          active ? statusColor[s] + " font-semibold" : "border-border text-muted-foreground hover:bg-muted"
                        } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
                {selectedTabs.length > 0 && (
                  <p className="text-[10px] text-muted-foreground mt-1.5">Close all tabs to free this table.</p>
                )}
              </div>

              {/* Open tabs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Open tabs</p>
                  <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => openTab(selectedTable.id, 1)}>
                    <Plus className="h-3 w-3" /> Walk-in tab
                  </Button>
                </div>

                {selectedTabs.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No active tabs. Customers can scan the QR or staff can open a walk-in tab.
                  </div>
                ) : (
                  selectedTabs.map((tab) => {
                    // Show the live bill summary for this open tab, not the whole table.
                    const tabOrders = getOrdersForTab(tab.id);
                    const tabTotal = tabOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
                    const itemCount = tabOrders.reduce(
                      (sum, order) =>
                        sum + order.items.reduce((itemSum, item) => itemSum + (Number(item.quantity) || 1), 0),
                      0
                    );
                    const orderCount = tabOrders.length;
                    const lastActivity = tab.lastActivityAt ?? tab.openedAt;
                    const idleMin = Math.floor((Date.now() - new Date(lastActivity).getTime()) / 60000);
                    const stale = idleMin >= 45;
                    return (
                      <Card key={tab.id} className={`p-3 space-y-2 ${stale ? "border-warning/50 bg-warning/5" : ""}`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              T{tab.tableNumber}{tab.letter ? `·${tab.letter}` : ""}
                              {tab.partySize ? <span className="text-muted-foreground font-normal"> · {tab.partySize} ppl</span> : null}
                            </p>
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" /> opened {new Date(tab.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              {idleMin > 0 && <span> · idle {idleMin}m</span>}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-semibold text-foreground">{formatPrice(tabTotal)}</p>
                            <p className="text-[10px] text-muted-foreground">{itemCount} item{itemCount === 1 ? "" : "s"} · {orderCount} order{orderCount === 1 ? "" : "s"}</p>
                            {/* DEBUG: Show tabOrders for diagnosis */}
                            <details style={{fontSize:10, color:'#888'}}>
                              <summary>Debug: tabOrders</summary>
                              <pre>{JSON.stringify(tabOrders, null, 2)}</pre>
                            </details>
                          </div>
                        </div>

                        {stale && (
                          <div className="flex items-center gap-1.5 text-[11px] text-warning">
                            <AlertTriangle className="h-3 w-3" /> No activity for 45+ min — possible walkout
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setMoveTabFor(tab)}>
                            <ArrowRightLeft className="h-3 w-3" /> Move
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setMergeTabFor(tab)}>
                            <Merge className="h-3 w-3" /> Merge
                          </Button>
                          <Button
                            size="sm"
                            className="h-7 text-xs gap-1"
                            onClick={() => {
                              if (confirm(`Close tab T${tab.tableNumber}${tab.letter ? `·${tab.letter}` : ""}? Total: ${formatPrice(tabTotal)}`)) {
                                closeTab(tab.id);
                                toast.success("Tab closed");
                              }
                            }}
                          >
                            <Receipt className="h-3 w-3" /> Close
                          </Button>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>

              {isManager && (
                <Button
                  variant="outline"
                  className="w-full gap-1.5"
                  onClick={() => {
                    if (selectedTabs.length > 0) {
                      toast.error("Close all open tabs before removing the table.");
                      return;
                    }
                    if (confirm("Remove this table?")) { removeTable(selectedTable.id); setSelected(null); }
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Remove table
                </Button>
              )}
            </div>
          </aside>
        </>
      )}

      {moveTabFor && (
        <MoveTabDialog
          tab={moveTabFor}
          tables={tables}
          getOpenTabsForTable={getOpenTabsForTable}
          onClose={() => setMoveTabFor(null)}
          onConfirm={(newTableId) => {
            moveTab(moveTabFor.id, newTableId);
            setMoveTabFor(null);
            const newT = tables.find((t) => t.id === newTableId);
            toast.success(`Moved to Table ${newT?.number}`);
            setSelected(newTableId);
          }}
        />
      )}

      {mergeTabFor && (
        <MergeTabDialog
          tab={mergeTabFor}
          allOpenTabs={tabs.filter((t) => !t.closedAt && t.id !== mergeTabFor.id)}
          onClose={() => setMergeTabFor(null)}
          onConfirm={(targetTabId) => {
            mergeTabs(mergeTabFor.id, targetTabId);
            setMergeTabFor(null);
            toast.success("Tabs merged");
          }}
        />
      )}

      {showAdd && isManager && (
        <AddTableDialog
          onClose={() => setShowAdd(false)}
          addTable={addTable}
          onZoneLimitHit={() => { setShowAdd(false); setUpgrade({ limit: "zones", action: "create more zones" }); }}
        />
      )}

      <UpgradePrompt
        open={!!upgrade}
        onClose={() => setUpgrade(null)}
        attemptedAction={upgrade?.action ?? ""}
        limit={upgrade?.limit ?? "tables"}
      />
    </div>
  );
}

function AddTableDialog({ onClose, addTable, onZoneLimitHit }: { onClose: () => void; addTable: ReturnType<typeof useBar>["addTable"]; onZoneLimitHit?: () => void }) {
  const { tables, venueProfile } = useBar();
  const { withinLimit } = useSubscription();
  const knownZones = Array.from(
    new Set<string>([
      "Indoor", "Outdoor", "VIP", "Bar",
      ...tables.map((t) => t.zone),
      ...(venueProfile.customZones ?? []),
    ])
  );
  const existingNumbers = useMemo(() => new Set(tables.map((t) => t.number)), [tables]);
  const nextNumber = useMemo(() => {
    let n = 1;
    while (existingNumbers.has(n)) n++;
    return n;
  }, [existingNumbers]);

  const [number, setNumber] = useState(nextNumber);
  const [seats, setSeats] = useState(4);
  const [zone, setZone] = useState<string>(knownZones[0] ?? "Indoor");
  const [customZone, setCustomZone] = useState("");
  const [shape, setShape] = useState<"round" | "square">("round");
  const finalZone = zone === "__custom__" ? customZone.trim() : zone;

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Add new table</h2>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted-foreground">Table number</label>
            <Input type="number" value={number} onChange={(e) => setNumber(+e.target.value)} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Seats</label>
            <Input type="number" value={seats} onChange={(e) => setSeats(+e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="text-xs text-muted-foreground">Zone / area</label>
            <select value={zone} onChange={(e) => setZone(e.target.value)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
              {knownZones.map((z) => <option key={z} value={z}>{z}</option>)}
              <option value="__custom__">+ New zone…</option>
            </select>
            {zone === "__custom__" && (
              <Input
                className="mt-2"
                placeholder="Rooftop · Garden · Lounge · Smoking…"
                value={customZone}
                onChange={(e) => setCustomZone(e.target.value)}
                autoFocus
              />
            )}
          </div>
          <div className="col-span-2">
            <label className="text-xs text-muted-foreground">Shape</label>
            <select value={shape} onChange={(e) => setShape(e.target.value as "round" | "square")} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="round">Round</option><option value="square">Square</option>
            </select>
          </div>
        </div>
        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!finalZone}
            onClick={() => {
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
              addTable({
                number, seats, zone: finalZone, shape, status: "available", x: 50, y: 50,
                tenantId: ""
              });
              toast.success(`Table ${number} added to ${finalZone}`);
              onClose();
            }}
          >
            Add Table
          </Button>
        </div>
      </Card>
    </div>
  );
}

function MoveTabDialog({
  tab, tables, getOpenTabsForTable, onClose, onConfirm,
}: {
  tab: TableTab;
  tables: BarTable[];
  getOpenTabsForTable: (id: string) => TableTab[];
  onClose: () => void;
  onConfirm: (newTableId: string) => void;
}) {
  const [target, setTarget] = useState<string>("");
  const candidates = tables.filter((t) => t.id !== tab.tableId && t.status !== "cleaning");
  return (
    <div className="fixed inset-0 z-[60] bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Move tab T{tab.tableNumber}{tab.letter ? `·${tab.letter}` : ""}
          </h2>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <p className="text-xs text-muted-foreground">Pick a destination table. All orders on this tab will follow.</p>
        <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto">
          {candidates.map((t) => {
            const occ = getOpenTabsForTable(t.id).length;
            const selected = target === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTarget(t.id)}
                className={`p-2.5 rounded-lg border-2 text-center transition ${
                  selected ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                }`}
              >
                <p className="text-base font-bold text-foreground">{t.number}</p>
                <p className="text-[10px] text-muted-foreground">{t.zone} · {t.seats}p</p>
                {occ > 0 && <p className="text-[10px] text-primary mt-0.5">{occ} tab{occ > 1 ? "s" : ""}</p>}
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!target} onClick={() => target && onConfirm(target)}>
            <ArrowRightLeft className="h-4 w-4 mr-1.5" /> Move tab
          </Button>
        </div>
      </Card>
    </div>
  );
}

function MergeTabDialog({
  tab, allOpenTabs, onClose, onConfirm,
}: {
  tab: TableTab;
  allOpenTabs: TableTab[];
  onClose: () => void;
  onConfirm: (targetTabId: string) => void;
}) {
  const [target, setTarget] = useState<string>("");
  return (
    <div className="fixed inset-0 z-[60] bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Merge tab T{tab.tableNumber}{tab.letter ? `·${tab.letter}` : ""}
          </h2>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <p className="text-xs text-muted-foreground">
          All orders from this tab will be moved into the target tab. This tab will be closed.
        </p>
        <div className="space-y-1.5 max-h-72 overflow-y-auto">
          {allOpenTabs.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">No other open tabs to merge into.</p>
          )}
          {allOpenTabs.map((t) => {
            const selected = target === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTarget(t.id)}
                className={`w-full text-left p-3 rounded-lg border-2 transition ${
                  selected ? "border-primary bg-primary/10" : "border-border hover:bg-muted"
                }`}
              >
                <p className="text-sm font-semibold text-foreground">
                  T{t.tableNumber}{t.letter ? `·${t.letter}` : ""}
                  {t.partySize ? <span className="text-muted-foreground font-normal"> · {t.partySize}p</span> : null}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  opened {new Date(t.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!target} onClick={() => target && onConfirm(target)}>
            <Merge className="h-4 w-4 mr-1.5" /> Merge
          </Button>
        </div>
      </Card>
    </div>
  );
}
