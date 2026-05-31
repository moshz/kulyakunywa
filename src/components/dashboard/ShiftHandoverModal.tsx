import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useBar } from "@/context/BarContext";
import { X, FileText, MessageCircle, Mail, Trophy, Receipt, BellRing } from "lucide-react";

const SHOWN_KEY = "bar-os:shift-handover-shown-date";

/**
 * Auto-shown end-of-shift summary modal. Triggers once per day when the
 * configured shift-end time passes, if `shiftReportEnabled` is on.
 * Also openable manually via `<button data-shift-handover>`-like trigger.
 */
export function ShiftHandoverModal({ openSignal, onClose }: { openSignal: number; onClose: () => void }) {
  const { orders, tabs, serviceRequests, formatPrice, venueProfile, venueName } = useBar();
  const [open, setOpen] = useState(false);

  // Auto-trigger
  useEffect(() => {
    if (!venueProfile.shiftReportEnabled) return;
    const time = venueProfile.shiftReportAt || "23:00";
    const [hh, mm] = time.split(":").map(Number);
    const check = () => {
      const today = new Date().toDateString();
      if (localStorage.getItem(SHOWN_KEY) === today) return;
      const now = new Date();
      if (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= (mm || 0))) {
        localStorage.setItem(SHOWN_KEY, today);
        setOpen(true);
      }
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [venueProfile.shiftReportEnabled, venueProfile.shiftReportAt]);

  // Manual open via prop signal
  useEffect(() => {
    if (openSignal > 0) setOpen(true);
  }, [openSignal]);

  const close = () => { setOpen(false); onClose(); };

  const { revenue, topItems, tablesServed, unresolved, summaryText } = useMemo(() => {
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const tdy = orders.filter((o) => new Date(o.createdAt) >= todayStart && o.status !== "cancelled");
    const revenue = tdy.reduce((s, o) => s + o.total, 0);
    const tablesServed = new Set(tdy.map((o) => o.tableId)).size;
    const unresolved = serviceRequests.filter((r) => !r.resolved);
    const map = new Map<string, { name: string; qty: number }>();
    tdy.forEach((o) => o.items.forEach((i) => {
      const e = map.get(i.drinkId) ?? { name: i.name, qty: 0 };
      e.qty += i.quantity;
      map.set(i.drinkId, e);
    }));
    const topItems = Array.from(map.values()).sort((a, b) => b.qty - a.qty).slice(0, 5);

    const summaryText = [
      `🍻 ${venueName} — End of shift summary`,
      ``,
      `💰 Revenue: ${formatPrice(revenue)}`,
      `📋 Orders: ${tdy.length}`,
      `🪑 Tables served: ${tablesServed}`,
      `🔔 Unresolved requests: ${unresolved.length}`,
      ``,
      `Top sellers:`,
      ...topItems.map((t) => `  • ${t.qty}× ${t.name}`),
    ].join("\n");

    return { revenue, topItems, tablesServed, unresolved, summaryText };
  }, [orders, serviceRequests, venueName, formatPrice]);

  if (!open) return null;

  const send = (kind: "wa" | "email") => {
    const text = encodeURIComponent(summaryText);
    if (kind === "wa") window.open(`https://wa.me/?text=${text}`, "_blank");
    else window.open(`mailto:?subject=${encodeURIComponent(`${venueName} — shift summary`)}&body=${text}`, "_blank");
  };

  return (
    <div className="fixed inset-0 z-[80] bg-foreground/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <Card className="w-full max-w-md p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Shift handover ready</h2>
          </div>
          <button onClick={close} className="p-1 rounded-md hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-lg bg-success/10 border border-success/30">
            <p className="text-success/80 text-[10px] uppercase font-semibold">Revenue</p>
            <p className="text-base font-bold text-foreground">{formatPrice(revenue)}</p>
          </div>
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/30">
            <p className="text-primary/80 text-[10px] uppercase font-semibold">Tables served</p>
            <p className="text-base font-bold text-foreground">{tablesServed}</p>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1.5">
            <Trophy className="h-3 w-3" /> Top sellers
          </p>
          {topItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">No items sold today.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {topItems.map((t) => (
                <li key={t.name} className="flex justify-between"><span>{t.name}</span><span className="text-muted-foreground">×{t.qty}</span></li>
              ))}
            </ul>
          )}
        </div>

        {unresolved.length > 0 && (
          <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 text-xs">
            <p className="font-semibold text-foreground flex items-center gap-1.5"><BellRing className="h-3 w-3" /> {unresolved.length} unresolved request{unresolved.length === 1 ? "" : "s"}</p>
            <p className="text-muted-foreground mt-0.5">Resolve them before signing off.</p>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={() => send("wa")}>
            <MessageCircle className="h-4 w-4 mr-1.5" /> WhatsApp
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => send("email")}>
            <Mail className="h-4 w-4 mr-1.5" /> Email
          </Button>
        </div>
      </Card>
    </div>
  );
}
