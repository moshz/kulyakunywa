import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useBar } from "@/context/BarContext";
import { Bell, BellRing, Receipt, Droplet, Check, Clock } from "lucide-react";

const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
};

export function ServiceRequestsPanel() {
  const { serviceRequests, resolveServiceRequest } = useBar();
  const pending = serviceRequests.filter((r) => !r.resolved);
  const lastSeenIds = useRef(new Set<string>(pending.map((r) => r.id)));

  // Audible chime + flash effect when new request arrives
  useEffect(() => {
    const newOnes = pending.filter((r) => !lastSeenIds.current.has(r.id));
    if (newOnes.length > 0) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        o.start(); o.stop(ctx.currentTime + 0.45);
      } catch { /* noop */ }
    }
    lastSeenIds.current = new Set(pending.map((r) => r.id));
  }, [pending]);

  const icon = (t: "waiter" | "bill" | "water") =>
    t === "bill" ? <Receipt className="h-3.5 w-3.5" />
    : t === "water" ? <Droplet className="h-3.5 w-3.5" />
    : <Bell className="h-3.5 w-3.5" />;
  const label = (t: "waiter" | "bill" | "water") =>
    t === "bill" ? "Wants the bill"
    : t === "water" ? "Wants water"
    : "Calling waiter";

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
          {pending.length > 0 && <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />}
          Service requests
        </h2>
        <span className="text-xs text-muted-foreground">{pending.length} pending</span>
      </div>
      {pending.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">
          <BellRing className="h-8 w-8 mx-auto mb-2 opacity-40" />
          No requests right now.
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {pending.map((r) => (
            <div key={r.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-warning/5 border border-warning/30">
              <div className="h-9 w-9 rounded-md bg-warning/20 text-warning flex items-center justify-center shrink-0 font-semibold text-sm">
                T{r.tableNumber}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  {icon(r.type)} {label(r.type)}
                </p>
                <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Clock className="h-2.5 w-2.5" /> {ago(r.createdAt)}
                </p>
              </div>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => resolveServiceRequest(r.id)}>
                <Check className="h-3 w-3" /> Resolved
              </Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
