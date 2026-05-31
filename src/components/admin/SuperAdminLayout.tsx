import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Users,
  Package,
  Crown,
  ArrowLeft,
  Shield,
  Menu,
  PanelLeftClose,
  PanelLeft,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTenant } from "@/context/TenantContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/tenants", label: "Tenants", icon: Building2 },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: CreditCard },
  { to: "/admin/staff", label: "Users & access", icon: Users },
  { to: "/admin/menu-insights", label: "Menu & pricing", icon: BarChart3 },
  { to: "/admin/inventory", label: "Inventory", icon: Package },
  { to: "/admin/plans", label: "Plans & limits", icon: Crown },
] as const;

function titleForPath(pathname: string): string {
  const hit = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));
  return hit?.label ?? "Platform admin";
}

function NavLinks({
  collapsed,
  onPick,
}: {
  collapsed: boolean;
  onPick?: () => void;
}) {
  const location = useLocation();
  return (
    <>
      {NAV.map((it) => {
        const active = it.end
          ? location.pathname === it.to
          : location.pathname === it.to || location.pathname.startsWith(`${it.to}/`);
        const inner = (
          <NavLink
            to={it.to}
            end={it.end}
            onClick={() => onPick?.()}
            className={cn(
              "flex items-center gap-3 rounded-lg text-sm transition-colors outline-none",
              collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2.5",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <it.icon className={cn("h-4 w-4 shrink-0", active && "opacity-100")} />
            {!collapsed && <span className="truncate font-medium">{it.label}</span>}
          </NavLink>
        );
        if (collapsed) {
          return (
            <Tooltip key={it.to} delayDuration={0}>
              <TooltipTrigger asChild>{inner}</TooltipTrigger>
              <TooltipContent side="right" className="font-medium">
                {it.label}
              </TooltipContent>
            </Tooltip>
          );
        }
        return <div key={it.to}>{inner}</div>;
      })}
    </>
  );
}

export function SuperAdminLayout() {
  const { currentUser } = useTenant();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageTitle = useMemo(() => titleForPath(location.pathname), [location.pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="min-h-screen flex flex-col bg-muted/30">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] p-0 flex flex-col">
              <SheetHeader className="p-4 border-b border-border text-left space-y-1">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <SheetTitle className="text-base">Platform admin</SheetTitle>
                    <p className="text-xs text-muted-foreground truncate font-normal">
                      {currentUser?.email}
                    </p>
                  </div>
                </div>
              </SheetHeader>
              <ScrollArea className="flex-1">
                <nav className="flex flex-col gap-1 p-3">
                  <NavLinks collapsed={false} onPick={() => setMobileOpen(false)} />
                </nav>
              </ScrollArea>
              <div className="p-3 border-t border-border">
                <NavLink
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to venue
                </NavLink>
              </div>
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">Super admin</p>
            <p className="text-sm font-semibold text-foreground truncate">{pageTitle}</p>
          </div>
        </header>

        <div className="flex flex-1 min-h-0">
          {/* Desktop sidebar */}
          <aside
            className={cn(
              "hidden lg:flex flex-col border-r border-border bg-card shadow-sm transition-[width] duration-200 ease-out",
              collapsed ? "w-[72px]" : "w-60"
            )}
          >
            <div
              className={cn(
                "flex h-14 items-center border-b border-border shrink-0",
                collapsed ? "justify-center px-2" : "gap-2 px-3"
              )}
            >
              <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <Shield className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground leading-tight truncate">
                    Platform admin
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">{currentUser?.email}</p>
                </div>
              )}
              {!collapsed && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={() => setCollapsed(true)}
                      aria-label="Collapse sidebar"
                    >
                      <PanelLeftClose className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Collapse</TooltipContent>
                </Tooltip>
              )}
            </div>

            {collapsed && (
              <div className="flex justify-center py-2 border-b border-border">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setCollapsed(false)}
                      aria-label="Expand sidebar"
                    >
                      <PanelLeft className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Expand</TooltipContent>
                </Tooltip>
              </div>
            )}

            <ScrollArea className="flex-1">
              <nav className={cn("flex flex-col gap-1 p-2", collapsed && "items-stretch")}>
                <NavLinks collapsed={collapsed} />
              </nav>
            </ScrollArea>

            <Separator />
            <div className="p-2">
              {collapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <NavLink
                      to="/dashboard"
                      className="flex items-center justify-center rounded-lg text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors px-2 py-2"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                    </NavLink>
                  </TooltipTrigger>
                  <TooltipContent side="right">Back to my venue</TooltipContent>
                </Tooltip>
              ) : (
                <NavLink
                  to="/dashboard"
                  className="flex items-center gap-2 rounded-lg text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors px-3 py-2"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Back to my venue</span>
                </NavLink>
              )}
            </div>
          </aside>

          <main className="flex-1 min-w-0 flex flex-col">
            <div className="hidden lg:flex h-14 items-center border-b border-border bg-background/80 px-6 backdrop-blur">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                  Super admin
                </p>
                <h1 className="text-lg font-semibold text-foreground leading-tight">{pageTitle}</h1>
              </div>
            </div>
            <div className="flex-1 overflow-auto">
              <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
                <Outlet />
              </div>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
