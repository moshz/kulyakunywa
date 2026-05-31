import { useCustomerRooms } from "@/hooks/use-customer-data";
import { Link } from "react-router-dom";
import { Beer, Moon, Sun, ArrowRight, Lock, Loader2, RefreshCw, Users, Building2 } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function BrowseRooms() {
  const { tenant, rooms, venueProfile, loading, error, refreshData } = useCustomerRooms();
  const { theme, toggle } = useTheme();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading rooms...</span>
        </div>
      </div>
    );
  }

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
  const floors = Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);

  const statusColor = (status: string) => {
    switch (status) {
      case "available": return "bg-success/15 border-success/40 text-success hover:bg-success/25";
      case "occupied": return "bg-primary/10 border-primary/40 text-primary hover:bg-primary/20";
      case "maintenance": return "bg-warning/10 border-warning/40 text-warning";
      case "cleaning": return "bg-muted border-border text-muted-foreground";
      case "reserved":
      case "out_of_order": return "bg-muted border-border text-muted-foreground";
      default: return "bg-muted border-border text-muted-foreground";
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case "available": return "Available";
      case "occupied": return "Occupied";
      case "maintenance": return "Maintenance";
      case "cleaning": return "Cleaning";
      case "reserved": return "Reserved";
      case "out_of_order": return "Out of Order";
      default: return status;
    }
  };

  const isBlocked = (status: string) => status === "maintenance" || status === "out_of_order" || status === "cleaning" || status === "reserved";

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
              <p className="text-[10px] text-muted-foreground leading-tight">Pick your room</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggle}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div className="text-center py-4">
          <h1 className="text-2xl sm:text-3xl font-semibold text-foreground">Welcome 🏨</h1>
          <p className="text-sm text-muted-foreground mt-1">Tap a room to start ordering room service.</p>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs flex-wrap">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-success" /> Available</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" /> Occupied</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-warning" /> Maintenance</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground" /> Cleaning</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-muted-foreground" /> Out of Order</span>
        </div>

        {floors.map((floor) => {
          const floorRooms = rooms.filter((r) => r.floor === floor);
          return (
            <section key={floor} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  Floor {floor}
                </h2>
                <span className="text-[11px] text-muted-foreground">
                  {floorRooms.filter((r) => r.status === "available").length} available
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {floorRooms.map((r) => {
                  const blocked = isBlocked(r.status);
                  const tone = statusColor(r.status);

                  const roomUrl = `/r/${r.id}?tenant=${tenant.slug}`;

                  const inner = (
                    <div className={`rounded-2xl border-2 p-4 transition-all ${tone} ${blocked ? "opacity-70 cursor-not-allowed" : ""}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-wider opacity-70">Room</p>
                          <p className="text-3xl font-bold">{r.number}</p>
                        </div>
                        <div className="text-right">
                          {blocked ? (
                            <span className="text-[10px] uppercase tracking-wide font-semibold flex items-center gap-1">
                              <Lock className="h-2.5 w-2.5" /> {statusLabel(r.status)}
                            </span>
                          ) : r.status === "occupied" ? (
                            <span className="text-[10px] uppercase tracking-wide font-semibold">Occupied</span>
                          ) : (
                            <span className="text-[10px] uppercase tracking-wide font-semibold">{statusLabel(r.status)}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-current/20">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {r.capacity} guests</span>
                          <span className="capitalize opacity-70">{r.type}</span>
                        </div>
                        {!blocked && <ArrowRight className="h-4 w-4" />}
                      </div>
                    </div>
                  );
                  return blocked ? (
                    <div key={r.id}>{inner}</div>
                  ) : (
                    <Link key={r.id} to={roomUrl}>{inner}</Link>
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
