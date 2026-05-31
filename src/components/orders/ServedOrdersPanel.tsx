import { useMemo, useState } from "react";
import { Order } from "@/types/bar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Clock, ChevronDown, RefreshCw, Eye } from "lucide-react";

const PAGE_SIZE = 12;

interface ServedOrdersPanelProps {
  orders: Order[];
  formatPrice: (n: number) => string;
  tabLabel: (tabId: string, tableNumber: number, roomNumber?: string) => string;
  processingIds: Set<string>;
  statusPending: boolean;
  onUndo: (orderId: string) => void;
  onPrintBill: (order: Order) => void;
}

export function ServedOrdersPanel({
  orders,
  formatPrice,
  tabLabel,
  processingIds,
  statusPending,
  onUndo,
  onPrintBill,
}: ServedOrdersPanelProps) {
  const sorted = useMemo(
    () =>
      [...orders].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [orders]
  );

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const visible = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;

  const toggleExpanded = (orderId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(orderId) ? next.delete(orderId) : next.add(orderId);
      return next;
    });
  };

  if (sorted.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        No served orders
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-0">
      <ScrollArea className="h-[min(52vh,480px)] pr-2">
        <div className="space-y-1.5">
          {visible.map((o) => {
            const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
            const busy = processingIds.has(o.id);
            const isExpanded = expandedIds.has(o.id);
            return (
              <div
                key={o.id}
                className="rounded-lg border border-border/80 bg-card px-2.5 py-2 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {tabLabel(o.tabId, o.tableNumber, o.roomNumber)}
                    </span>
                    <span className="text-sm font-semibold tabular-nums shrink-0">
                      {formatPrice(o.total)}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Clock className="h-2.5 w-2.5 shrink-0" />
                    {new Date(o.createdAt).toLocaleTimeString(undefined, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    · {itemCount} item{itemCount === 1 ? "" : "s"}
                    {o.customerName ? ` · ${o.customerName}` : ""}
                  </p>
                </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[10px]"
                      disabled={statusPending || busy}
                      onClick={() => onUndo(o.id)}
                      title="Move back to preparing"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 w-7 p-0"
                      onClick={() => onPrintBill(o)}
                      title="Print guest check"
                    >
                      <span className="text-[10px] font-bold">$</span>
                    </Button>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[10px] gap-1"
                    onClick={() => toggleExpanded(o.id)}
                  >
                    <Eye className="h-3 w-3" />
                    {isExpanded ? "Hide products" : "Reveal products"}
                  </Button>
                  <span className="text-[10px] text-muted-foreground">{itemCount} item{itemCount === 1 ? "" : "s"}</span>
                </div>

                {isExpanded && (
                  <div className="mt-2 rounded-md border border-border/70 bg-muted/20 p-2 text-xs text-foreground">
                    <div className="space-y-1.5">
                      {o.items.map((item, index) => (
                        <div key={`${o.id}-${index}`} className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium leading-tight">
                              {item.quantity}× {item.name}
                            </p>
                            {item.notes && (
                              <p className="text-[10px] text-muted-foreground">{item.notes}</p>
                            )}
                          </div>
                          <span className="shrink-0 text-[10px] text-muted-foreground">
                            {formatPrice(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
      {hasMore && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2 w-full text-xs gap-1"
          onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
        >
          <ChevronDown className="h-3.5 w-3.5" />
          Show {Math.min(PAGE_SIZE, sorted.length - visibleCount)} more ({sorted.length - visibleCount} remaining)
        </Button>
      )}
      <p className="text-[10px] text-muted-foreground text-center mt-1.5 tabular-nums">
        Showing {visible.length} of {sorted.length} served
      </p>
    </div>
  );
}
