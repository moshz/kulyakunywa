import { useEffect, useState } from "react";
import { useBar } from "@/context/BarContext";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import {
  Inbox,
  ChefHat,
  Clock,
  Check,
  BellRing,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from "lucide-react";

/**
 * /bar — Bartender fullscreen display.
 * Designed for a TV or wall-mounted tablet. Shows ONLY New + Preparing
 * tickets with extra-large tap targets and a high-contrast layout.
 */
export default function BarDisplay() {
  const {
    orders,
    setOrderStatus,
    formatPrice,
    serviceRequests,
    resolveServiceRequest,
    venueName,
    getTabById,
  } = useBar();
  const { theme, setTheme } = useTheme();

  // live "time ago" — re-render every 20s
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((t) => t + 1), 20000);
    return () => clearInterval(id);
  }, []);

  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFs = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* user gesture / unsupported */
    }
  };

  const newOrders = orders
    .filter((o) => o.status === "new")
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const preparing = orders
    .filter((o) => o.status === "preparing")
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const pending = serviceRequests.filter((r) => !r.resolved);

  const ago = (iso: string) => {
    const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m`;
    return `${Math.floor(m / 60)}h`;
  };

  // Highlight orders waiting > 5 minutes
  const isStale = (iso: string) =>
    Date.now() - new Date(iso).getTime() > 5 * 60 * 1000;

  const tabSuffix = (tabId: string, tableNumber: number) => {
    const t = getTabById(tabId);
    const letter = t?.letter ? `·${t.letter}` : "";
    const ppl = t?.partySize ? ` · ${t.partySize}p` : "";
    const time = t ? ` · ${new Date(t.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "";
    return { title: `Table ${tableNumber}${letter}`, sub: `${ppl}${time}`.replace(/^ · /, "") };
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card/40 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl">
            🍻
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Bartender Display
            </p>
            <h1 className="text-xl font-semibold leading-tight">{venueName}</h1>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden sm:flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              <span className="text-muted-foreground">New</span>
              <span className="font-semibold">{newOrders.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-warning" />
              <span className="text-muted-foreground">Preparing</span>
              <span className="font-semibold">{preparing.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label="Toggle theme"
              className="h-10 w-10"
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={toggleFs}
              aria-label="Toggle fullscreen"
              className="h-10 w-10"
            >
              {isFs ? (
                <Minimize2 className="h-5 w-5" />
              ) : (
                <Maximize2 className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Service requests strip */}
      {pending.length > 0 && (
        <div className="px-6 py-3 border-b border-warning/30 bg-warning/10">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-warning font-semibold text-sm">
              <BellRing className="h-5 w-5 animate-pulse" />
              {pending.length} request{pending.length > 1 ? "s" : ""}
            </div>
            {pending.map((r) => (
              <button
                key={r.id}
                onClick={() => resolveServiceRequest(r.id)}
                className="px-4 py-2 rounded-full bg-background border border-warning/40 text-sm font-semibold hover:bg-warning/20 transition flex items-center gap-2"
              >
                <span className="text-warning">T{r.tableNumber}</span>
                <span className="text-foreground">
                  {r.type === "bill"
                    ? "Wants the bill"
                    : r.type === "waiter"
                    ? "Calling waiter"
                    : "Wants water"}
                </span>
                <Check className="h-4 w-4 opacity-60" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Two-column ticket board */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 overflow-hidden">
        {/* NEW */}
        <Column
          title="New"
          count={newOrders.length}
          icon={<Inbox className="h-6 w-6" />}
          accent="primary"
        >
          {newOrders.length === 0 ? (
            <Empty label="All caught up — no new orders" />
          ) : (
            newOrders.map((o) => (
              <article
                key={o.id}
                className={`rounded-2xl border-2 p-5 bg-card shadow-sm transition ${
                  isStale(o.createdAt)
                    ? "border-destructive/60 bg-destructive/5"
                    : "border-primary/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-3xl font-bold leading-none">
                      {tabSuffix(o.tabId, o.tableNumber).title}
                    </p>
                    {tabSuffix(o.tabId, o.tableNumber).sub && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {tabSuffix(o.tabId, o.tableNumber).sub}
                      </p>
                    )}
                    <p
                      className={`text-sm font-semibold mt-1 flex items-center gap-1.5 ${
                        isStale(o.createdAt)
                          ? "text-destructive"
                          : "text-muted-foreground"
                      }`}
                    >
                      <Clock className="h-4 w-4" /> {ago(o.createdAt)}
                    </p>
                  </div>
                  <p className="text-2xl font-bold tabular-nums">
                    {formatPrice(o.total)}
                  </p>
                </div>

                <ul className="space-y-1.5 mb-4">
                  {o.items.map((i, idx) => (
                    <li
                      key={idx}
                      className="flex items-baseline gap-3 text-lg"
                    >
                      <span className="text-primary font-bold w-10 tabular-nums">
                        {i.quantity}×
                      </span>
                      <span className="font-medium flex-1">{i.name}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  size="lg"
                  className="w-full h-14 text-base font-semibold"
                  onClick={() => setOrderStatus(o.id, "preparing")}
                >
                  <ChefHat className="mr-2 h-5 w-5" /> Start preparing
                </Button>
              </article>
            ))
          )}
        </Column>

        {/* PREPARING */}
        <Column
          title="Preparing"
          count={preparing.length}
          icon={<ChefHat className="h-6 w-6" />}
          accent="warning"
        >
          {preparing.length === 0 ? (
            <Empty label="Nothing in progress" />
          ) : (
            preparing.map((o) => (
              <article
                key={o.id}
                className="rounded-2xl border-2 border-warning/40 p-5 bg-card shadow-sm"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-3xl font-bold leading-none">
                      {tabSuffix(o.tabId, o.tableNumber).title}
                    </p>
                    {tabSuffix(o.tabId, o.tableNumber).sub && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {tabSuffix(o.tabId, o.tableNumber).sub}
                      </p>
                    )}
                    <p className="text-sm font-semibold mt-1 flex items-center gap-1.5 text-warning">
                      <Clock className="h-4 w-4" /> {ago(o.createdAt)}
                    </p>
                  </div>
                  <p className="text-2xl font-bold tabular-nums">
                    {formatPrice(o.total)}
                  </p>
                </div>

                <ul className="space-y-1.5 mb-4">
                  {o.items.map((i, idx) => (
                    <li
                      key={idx}
                      className="flex items-baseline gap-3 text-lg"
                    >
                      <span className="text-warning font-bold w-10 tabular-nums">
                        {i.quantity}×
                      </span>
                      <span className="font-medium flex-1">{i.name}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  size="lg"
                  className="w-full h-14 text-base font-semibold bg-success hover:bg-success/90 text-success-foreground"
                  onClick={() => setOrderStatus(o.id, "served")}
                >
                  <Check className="mr-2 h-5 w-5" /> Mark served
                </Button>
              </article>
            ))
          )}
        </Column>
      </main>
    </div>
  );
}

function Column({
  title,
  count,
  icon,
  accent,
  children,
}: {
  title: string;
  count: number;
  icon: React.ReactNode;
  accent: "primary" | "warning";
  children: React.ReactNode;
}) {
  const ring =
    accent === "primary"
      ? "border-primary/30 bg-primary/5 text-primary"
      : "border-warning/30 bg-warning/5 text-warning";
  return (
    <section className="flex flex-col min-h-0 rounded-2xl border border-border bg-muted/20">
      <header
        className={`flex items-center justify-between px-5 py-3 border-b-2 rounded-t-2xl ${ring}`}
      >
        <div className="flex items-center gap-2 font-semibold text-lg">
          {icon}
          {title}
        </div>
        <span className="text-2xl font-bold tabular-nums">{count}</span>
      </header>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">{children}</div>
    </section>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-border h-full min-h-[200px] flex items-center justify-center text-muted-foreground text-base">
      {label}
    </div>
  );
}
