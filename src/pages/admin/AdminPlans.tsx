import { Card } from "@/components/ui/card";
import { PLANS, PLAN_ORDER, formatUgx } from "@/types/subscription";
import { Check, X, Crown } from "lucide-react";

export default function AdminPlans() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Plans & Limits</h1>
        <p className="text-sm text-muted-foreground">
          Read-only reference for what each subscription tier unlocks. Updating prices and limits is a code-level change in
          <code className="mx-1 px-1 py-0.5 bg-muted rounded text-xs">src/types/subscription.ts</code>.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          return (
            <Card key={id} className={"p-5 flex flex-col " + (p.highlight ? "border-primary/40 ring-1 ring-primary/20" : "")}>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">{p.name}</h2>
                {p.highlight && <Crown className="h-4 w-4 text-primary" />}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{p.tagline}</p>
              <p className="text-2xl font-bold text-foreground mt-3">
                {p.priceUgx === 0 ? "Free" : formatUgx(p.priceUgx)}
                {p.priceUgx > 0 && <span className="text-sm font-normal text-muted-foreground"> / month</span>}
              </p>

              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <Limit label="Tables" value={p.maxTables} />
                <Limit label="Staff" value={p.maxStaff} />
                <Limit label="Zones" value={p.maxZones} />
              </dl>

              <ul className="mt-4 space-y-1.5 text-sm">
                {p.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {f.included
                      ? <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                      : <X className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}
                    <span className={f.included ? "text-foreground" : "text-muted-foreground line-through"}>{f.label}</span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Limit({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-md bg-muted/50 p-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold text-foreground">{value ?? "∞"}</p>
    </div>
  );
}
