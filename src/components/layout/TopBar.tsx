import { Bell, Search, Moon, Sun, BellRing, ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { useBar } from "@/context/BarContext";
import { useNewOrderAlerts } from "@/hooks/use-new-order-alerts";
import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

export function TopBar() {
  const { theme, toggle } = useTheme();
  const { currency, serviceRequests, resolveServiceRequest, acknowledgeServiceRequest, getTabById } = useBar();
  const { unseen, markSeen, recentAdditionTabIds } = useNewOrderAlerts();
  const [showAlerts, setShowAlerts] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setShowAlerts(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const pendingRequests = serviceRequests.filter((r) => !r.resolved);
  const totalAlerts = pendingRequests.length + unseen.length;

  const labelFor = (t: string) =>
    t === "waiter" ? "Calling waiter" : t === "bill" ? "Requesting bill" : "Wants water";

  const ago = (iso: string) => {
    const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    return `${Math.floor(m / 60)}h ago`;
  };

  const openAndMarkSeen = () => {
    const next = !showAlerts;
    setShowAlerts(next);
    if (next) {
      // Acknowledge pending requests immediately so customers see "staff on the way"
      pendingRequests.forEach((r) => {
        if (!r.acknowledgedAt) acknowledgeServiceRequest(r.id);
      });
      if (unseen.length > 0) {
        setTimeout(() => markSeen(unseen.map((o) => o.id)), 1500);
      }
    }
  };

  return (
    <header className="sticky top-0 z-50 h-14 border-b border-border/80 bg-background/95 backdrop-blur-xl shadow-[0_1px_0_rgba(255,255,255,0.04)] flex items-center justify-between px-3 sm:px-6 shrink-0 gap-2">
      <div className="flex items-center gap-3 flex-1 min-w-0 pl-10 md:pl-0">
        <div className="relative max-w-sm w-full hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search tables, orders, drinks…"
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-border/70 bg-muted/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-ring/60 focus:border-ring placeholder:text-muted-foreground/80 transition-all"
          />
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <span className="text-[10px] sm:text-xs text-muted-foreground hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted/60 border border-border/80 shadow-sm">
          {currency.symbol} {currency.code}
        </span>

        <Button variant="ghost" size="icon" onClick={toggle} className="text-muted-foreground rounded-full hover:bg-muted/70 hover:text-foreground transition-colors">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        {/* Combined notifications: new orders + service requests */}
        <div className="relative" ref={ref}>
          <Button
            variant="ghost"
            size="icon"
            className="relative text-muted-foreground rounded-full hover:bg-muted/70 hover:text-foreground transition-colors"
            onClick={openAndMarkSeen}
          >
            <Bell className={totalAlerts > 0 ? "h-4 w-4 text-warning animate-pulse" : "h-4 w-4"} />
            {totalAlerts > 0 && (
              <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-semibold flex items-center justify-center">
                {totalAlerts}
              </span>
            )}
          </Button>
          {showAlerts && (
            <div className="absolute right-0 top-full mt-1 w-96 rounded-lg border border-border bg-card shadow-xl z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-border flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Live alerts</p>
                <Link to="/orders" className="text-xs text-primary hover:underline" onClick={() => setShowAlerts(false)}>View all</Link>
              </div>

              {totalAlerts === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">All clear ✨</div>
              ) : (
                <div className="max-h-[420px] overflow-y-auto divide-y divide-border">
                  {/* New orders */}
                  {unseen.length > 0 && (
                    <div>
                      <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                        New orders ({unseen.length})
                      </p>
                      {unseen.slice(0, 8).map((o) => {
                        const tab = getTabById(o.tabId);
                        const isAddition = recentAdditionTabIds.has(o.tabId);
                        return (
                          <Link
                            key={o.id}
                            to="/orders"
                            onClick={() => setShowAlerts(false)}
                            className="w-full flex items-start gap-3 px-3 py-2.5 text-sm hover:bg-muted/50 transition-colors"
                          >
                            <ClipboardList className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-medium text-card-foreground">
                                  Table {o.tableNumber}{tab?.letter ? `·${tab.letter}` : ""}
                                </p>
                                {isAddition && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-warning/15 text-warning font-semibold uppercase">
                                    +Added
                                  </span>
                                )}
                                <span className="text-[10px] text-muted-foreground ml-auto">{ago(o.createdAt)}</span>
                              </div>
                              <p className="text-xs text-muted-foreground truncate">
                                {o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                              </p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {/* Service requests */}
                  {pendingRequests.length > 0 && (
                    <div>
                      <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-warning">
                        Service requests ({pendingRequests.length})
                      </p>
                      {pendingRequests.slice(0, 8).map((r) => (
                        <button
                          key={r.id}
                          onClick={() => resolveServiceRequest(r.id)}
                          className="w-full flex items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted/50 transition-colors text-left"
                        >
                          <BellRing className="h-4 w-4 text-warning shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-card-foreground">Table {r.tableNumber}</p>
                            <p className="text-xs text-muted-foreground">{labelFor(r.type)} · {ago(r.createdAt)}</p>
                          </div>
                          <span className="text-[10px] text-primary">Resolve</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <WorkspaceSwitcher />
      </div>
    </header>
  );
}
