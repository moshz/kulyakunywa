import { useCustomerTables } from "@/hooks/use-customer-data";
import { Link } from "react-router-dom";
import { Beer, Users, Moon, Sun, ArrowRight, Lock, Loader2, RefreshCw } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function Scan() {
  const { tenant, tables, venueProfile, loading, error, refreshData } = useCustomerTables();
  const { theme, toggle } = useTheme();

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading tables...</span>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center max-w-md">
          <h2 className="text-lg font-semibold mb-2 text-foreground">Unable to Load</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={refreshData} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
        </Card>
      </div>
    );
  }

  // Show tenant not found
  if (!tenant) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center max-w-md">
          <h2 className="text-lg font-semibold mb-2 text-foreground">Business Not Found</h2>
          <p className="text-muted-foreground">Please scan a valid QR code from the business.</p>
        </Card>
      </div>
    );
  }

  const venueName = tenant.name;
  const zones = Array.from(new Set(tables.map((t) => t.zone)));

  // Mock function for open tabs (would need to be implemented with real-time data)
  const getOpenTabsForTable = (tableId: string) => {
    // This would need to be implemented with real-time data from the database
    // For now, return empty array
    return [];
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Beer className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground leading-tight">{venueName}</p>
              <p className="text-[10px] text-muted-foreground leading-tight">Pick your table</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggle}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div className="text-center py-4">
          <h1 className="text-2xl sm:text-3xl font-semibold text-foreground">Welcome 🍻</h1>
          <p className="text-sm text-muted-foreground mt-1">Tap a table to start ordering. Sharing is fine — you'll get your own tab.</p>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs flex-wrap">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-success" /> Free</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Shared (open tabs)</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-warning" /> Reserved</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground" /> Cleaning</span>
        </div>

        {zones.map((zone) => {
          const zoneTables = tables.filter((t) => t.zone === zone);
          return (
            <section key={zone} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">{zone}</h2>
                <span className="text-[11px] text-muted-foreground">
                  {zoneTables.filter((t) => t.status !== "reserved" && t.status !== "cleaning").length} pickable
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {zoneTables.map((t) => {
                  const openTabs = getOpenTabsForTable(t.id);
                  const blocked = t.status === "reserved" || t.status === "cleaning";
                  const shared = openTabs.length > 0;
                  const tone = blocked
                    ? (t.status === "reserved"
                        ? "bg-warning/10 border-warning/40 text-warning"
                        : "bg-muted border-border text-muted-foreground")
                    : shared
                      ? "bg-primary/10 border-primary/40 text-primary hover:bg-primary/20"
                      : "bg-success/15 border-success/40 text-success hover:bg-success/25";
                  
                  // Create tenant-aware URL
                  const tableUrl = `/t/${t.id}?tenant=${tenant.slug}`;
                  
                  const inner = (
                    <div className={`rounded-2xl border-2 p-4 transition-all ${tone} ${blocked ? "opacity-70 cursor-not-allowed" : ""}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wider opacity-70">Table</p>
                          <p className="text-3xl font-bold">{t.number}</p>
                        </div>
                        <div className="text-right">
                          {blocked ? (
                            <span className="text-[10px] uppercase tracking-wide font-semibold flex items-center gap-1">
                              <Lock className="h-2.5 w-2.5" /> {t.status}
                            </span>
                          ) : shared ? (
                            <span className="text-[10px] uppercase tracking-wide font-semibold">
                              Shared · {openTabs.length} tab{openTabs.length > 1 ? "s" : ""}
                            </span>
                          ) : (
                            <span className="text-[10px] uppercase tracking-wide font-semibold">Free</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-current/20">
                        <span className="text-xs flex items-center gap-1"><Users className="h-3 w-3" /> {t.seats} seats</span>
                        {!blocked && <ArrowRight className="h-4 w-4" />}
                      </div>
                    </div>
                  );
                  return blocked ? (
                    <div key={t.id}>{inner}</div>
                  ) : (
                    <Link key={t.id} to={tableUrl}>{inner}</Link>
                  );
                })}
              </div>
            </section>
          );
        })}

        <p className="text-center text-[11px] text-muted-foreground pt-4 pb-8">
          Powered by <span className="text-primary font-medium">{venueName}</span>
        </p>
      </main>
    </div>
  );
}