import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, X, Sparkles } from "lucide-react";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";

const DISMISS_KEY = (tenantId: string) => `bar-os:${tenantId}:onboarding-dismissed`;

export function OnboardingChecklist() {
  const { drinks, tables, orders } = useBar();
  const { currentTenant } = useTenant();
  const tenantId = currentTenant?.id ?? "anon";
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY(tenantId)) === "1");
  }, [tenantId]);

  const steps = [
    { label: "Add your menu items", done: drinks.length > 0, to: "/menu" },
    { label: "Set up your floor plan", done: tables.length > 0, to: "/tables" },
    { label: "Print your first QR code", done: tables.length > 0, to: "/qr-codes" },
    { label: "Run a test order", done: orders.length > 0, to: "/scan" },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  const allDone = completedCount === steps.length;

  if (dismissed || allDone) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY(tenantId), "1");
    setDismissed(true);
  };

  return (
    <Card className="p-5 border-primary/30 bg-gradient-to-br from-primary/5 to-transparent relative">
      <button
        onClick={dismiss}
        className="absolute right-3 top-3 p-1 rounded-md hover:bg-muted text-muted-foreground"
        title="Dismiss"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Getting started</h2>
        <span className="text-[11px] text-muted-foreground">
          {completedCount}/{steps.length} complete
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden mb-3">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: `${(completedCount / steps.length) * 100}%` }}
        />
      </div>
      <ul className="space-y-1.5">
        {steps.map((s) => (
          <li key={s.label}>
            <Link
              to={s.to}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-muted/60 transition-colors"
            >
              {s.done
                ? <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                : <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
              <span className={`text-sm ${s.done ? "text-muted-foreground line-through" : "text-foreground"}`}>
                {s.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
