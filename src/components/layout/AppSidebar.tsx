import { useLocation, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Beer,
  GlassWater,
  ClipboardList,
  QrCode,
  Users,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  Sparkles,
  LayoutGrid,
  CreditCard,
  Shield,
  Lock,
  Crown,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback } from "react";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { useKitchenQueueCounts } from "@/hooks/use-kitchen-queue-counts";
import { useSubscription } from "@/context/SubscriptionContext";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/** Viewports below this use overlay drawer + menu control (tablets + phones). */
const OVERLAY_BREAKPOINT = 1024;

interface MenuItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  requiredRole?: "admin" | "manager";
  requiredFeature?:
    | "happy_hour"
    | "membership_tiers"
    | "cover_minspend"
    | "split_bill_print"
    | "zone_xreport"
    | "live_status";
  premiumOnly?: boolean;
}

const menuGroups: { label: string; items: MenuItem[] }[] = [
  {
    label: "Operations",
    items: [
      { title: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
      { title: "Live Orders", icon: ClipboardList, path: "/orders" },
      { title: "Tables & Rooms", icon: LayoutGrid, path: "/tables", requiredRole: "manager" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { title: "Menu", icon: GlassWater, path: "/menu", requiredRole: "manager" },
      { title: "QR Codes", icon: QrCode, path: "/qr-codes", requiredRole: "manager" },


    ],
  },
  {
    label: "Team",
    items: [
      { title: "Staff", icon: Users, path: "/staff", requiredRole: "admin" },
      { title: "Reports", icon: BarChart3, path: "/reports", requiredRole: "manager" },
      { title: "Branches", icon: Building2, path: "/branches", requiredRole: "manager" },
    ],
  },
  {
    label: "System",
    items: [
      { title: "Settings", icon: Settings, path: "/settings", requiredRole: "admin" },
      { title: "Billing", icon: CreditCard, path: "/billing", requiredRole: "admin" },
    ],
  },
];

function useOverlaySidebar() {
  const [overlay, setOverlay] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < OVERLAY_BREAKPOINT : false
  );

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${OVERLAY_BREAKPOINT - 1}px)`);
    const sync = () => setOverlay(mql.matches);
    mql.addEventListener("change", sync);
    sync();
    return () => mql.removeEventListener("change", sync);
  }, []);

  return overlay;
}

export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const overlay = useOverlaySidebar();
  const location = useLocation();
  const { venueName } = useBar();
  const { currentTenant, isSuperAdmin, currentRole, isManager } = useTenant();
  const { liveOrdersBadge } = useKitchenQueueCounts();
  const { subscription, plan, daysLeft, isTrial, isLocked, hasFeature, isLoading: subLoading } = useSubscription();

  const ordersBadge = liveOrdersBadge;

  useEffect(() => {
    if (overlay) setMobileOpen(false);
  }, [location.pathname, overlay]);

  const hasAccessMemo = useCallback(
    (item: MenuItem) => {
      if (isSuperAdmin) return true;
      if (item.requiredRole === "admin" && currentRole !== "admin") return false;
      if (item.requiredRole === "manager" && !isManager) return false;
      if (item.requiredFeature && !hasFeature(item.requiredFeature)) return false;
      if (item.premiumOnly && plan.id !== "premium" && !isTrial) return false;
      return true;
    },
    [isSuperAdmin, currentRole, isManager, hasFeature, plan.id, isTrial]
  );

  const getRestrictionReason = (item: MenuItem) => {
    if (item.requiredRole === "admin" && currentRole !== "admin") return "Admin only";
    if (item.requiredRole === "manager" && !isManager) return "Manager+ only";
    if (item.requiredFeature && !hasFeature(item.requiredFeature)) return "Premium feature";
    if (item.premiumOnly && plan.id !== "premium" && !isTrial) return "Premium only";
    return null;
  };

  const showLabels = !collapsed || overlay;

  const sidebarContent = (
    <>
      {/* Workspace header */}
      <div
        className={cn(
          "flex shrink-0 items-center border-b border-border/60 bg-muted/20 px-3 h-[3.25rem]",
          collapsed && !overlay ? "justify-center px-2" : "justify-between gap-2"
        )}
      >
        <div className={cn("flex min-w-0 items-center gap-2.5", collapsed && !overlay && "justify-center")}>
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-background text-base shadow-sm",
              "ring-1 ring-black/[0.03] dark:ring-white/[0.06]"
            )}
          >
            {currentTenant?.logo || <Beer className="h-4 w-4 text-primary" />}
          </div>
          {showLabels && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold leading-tight tracking-tight text-foreground">
                {currentTenant?.name || venueName}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/90">
                  Bar OS
                </span>
                {!isSuperAdmin && !subLoading && (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                      isLocked
                        ? "bg-destructive/12 text-destructive"
                        : plan.id === "premium"
                          ? "bg-primary/12 text-primary"
                          : plan.id === "basic"
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                            : "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                    )}
                  >
                    {isLocked ? "Locked" : plan.name}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        {overlay && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-2 py-3">
        {menuGroups.map((group) => (
          <div key={group.label} className="mb-1">
            {showLabels && (
              <p className="mb-1.5 px-2.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/80">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = location.pathname === item.path;
                const showBadge = item.path === "/orders" && ordersBadge > 0;
                const hasItemAccess = hasAccessMemo(item);
                const restrictionReason = getRestrictionReason(item);
                const target = hasItemAccess ? item.path : "/billing";

                const linkBody = (
                  <Link
                    to={target}
                    onClick={() => overlay && setMobileOpen(false)}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-md text-[13px] transition-[background-color,color,box-shadow] duration-150 ease-out",
                      collapsed && !overlay ? "mx-1 justify-center px-0 py-2" : "mx-0 px-2.5 py-2",
                      active && hasItemAccess
                        ? "bg-primary/[0.09] font-medium text-foreground shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.12)] dark:bg-primary/15 dark:shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.18)]"
                        : hasItemAccess
                          ? "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                          : "cursor-pointer text-muted-foreground/45 hover:bg-muted/40 hover:text-muted-foreground"
                    )}
                    title={collapsed && !overlay ? (restrictionReason || item.title) : undefined}
                  >
                    {/* Notion-style active rail */}
                    {active && hasItemAccess && (
                      <span
                        className="absolute left-0 top-1/2 h-[calc(100%-10px)] w-[3px] -translate-y-1/2 rounded-r-full bg-primary"
                        aria-hidden
                      />
                    )}
                    <span
                      className={cn(
                        "relative flex shrink-0 items-center justify-center",
                        collapsed && !overlay ? "" : ""
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-opacity duration-150",
                          active && hasItemAccess ? "text-primary" : "opacity-90 group-hover:opacity-100"
                        )}
                        strokeWidth={active && hasItemAccess ? 2.25 : 2}
                      />
                      {!hasItemAccess && (
                        <Lock className="absolute -right-1 -top-1 h-2.5 w-2.5 text-muted-foreground/80" />
                      )}
                    </span>
                    {showLabels && (
                      <span className="min-w-0 flex-1 truncate leading-snug">{item.title}</span>
                    )}
                    {showLabels && !hasItemAccess && restrictionReason && (
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                        {restrictionReason}
                      </span>
                    )}
                    {showBadge && hasItemAccess && (
                      <span className="ml-auto shrink-0 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-destructive-foreground shadow-sm">
                        {ordersBadge}
                      </span>
                    )}
                  </Link>
                );

                if (collapsed && !overlay) {
                  return (
                    <Tooltip key={item.path} delayDuration={250}>
                      <TooltipTrigger asChild>{linkBody}</TooltipTrigger>
                      <TooltipContent side="right" sideOffset={10} className="font-medium">
                        {restrictionReason ? `${item.title} (${restrictionReason})` : item.title}
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return <div key={item.path}>{linkBody}</div>;
              })}
            </div>
          </div>
        ))}
      </nav>

      {isSuperAdmin && (
        <div className="px-2 pb-1">
          {collapsed && !overlay ? (
            <Tooltip delayDuration={250}>
              <TooltipTrigger asChild>
                <Link
                  to="/admin"
                  className="flex items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/[0.06] py-2 text-violet-700 transition-colors hover:bg-violet-500/10 dark:text-violet-300 mx-1"
                >
                  <Shield className="h-4 w-4 shrink-0" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={10} className="font-medium">
                Admin console
              </TooltipContent>
            </Tooltip>
          ) : (
            <Link
              to="/admin"
              onClick={() => overlay && setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg border border-violet-500/25 bg-violet-500/[0.06] px-2.5 py-2 text-[13px] font-medium text-violet-700 transition-colors hover:bg-violet-500/10 dark:text-violet-300",
                collapsed && !overlay && "justify-center px-0"
              )}
            >
              <Shield className="h-4 w-4 shrink-0" />
              {showLabels && <span>Admin console</span>}
            </Link>
          )}
        </div>
      )}

      {showLabels && !isSuperAdmin && (
        <div className="px-2 pb-2">
          <Link
            to="/billing"
            onClick={() => overlay && setMobileOpen(false)}
            className={cn(
              "block rounded-xl border p-3 transition-[border-color,background-color] duration-150",
              isLocked
                ? "border-destructive/35 bg-destructive/[0.07] hover:bg-destructive/10"
                : isTrial
                  ? "border-amber-500/30 bg-amber-500/[0.06] hover:bg-amber-500/10"
                  : "border-primary/20 bg-gradient-to-br from-primary/[0.08] to-transparent hover:from-primary/[0.12]"
            )}
          >
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Sparkles
                className={cn(
                  "h-3.5 w-3.5",
                  isLocked ? "text-destructive" : isTrial ? "text-amber-600 dark:text-amber-400" : "text-primary"
                )}
              />
              {plan.name}
              {subscription.cancelAtPeriodEnd && !isLocked ? (
                <span className="text-[10px] font-normal text-muted-foreground">· ending</span>
              ) : null}
              {plan.id === "premium" && <Crown className="ml-0.5 h-3.5 w-3.5 text-primary" />}
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {subLoading
                ? "Loading subscription…"
                : isLocked
                  ? "Subscription locked — renew to restore access."
                  : isTrial
                    ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in trial. Upgrade anytime.`
                    : subscription.cancelAtPeriodEnd
                      ? `Active until ${new Date(subscription.renewsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}.`
                      : subscription.paymentMethodKind === "card"
                        ? `Renews ${new Date(subscription.renewsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · Card`
                        : `Renews ${new Date(subscription.renewsAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}.`}
            </p>
          </Link>
        </div>
      )}

      {!overlay && (
        <div className="mt-auto border-t border-border/60 bg-muted/10">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-11 w-full items-center justify-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Collapse</span>
              </>
            )}
          </button>
        </div>
      )}
    </>
  );

  const asideClass = cn(
    "flex flex-col border-border/70 bg-sidebar text-sidebar-foreground",
    "supports-[backdrop-filter]:bg-sidebar/95",
    overlay
      ? cn(
          "fixed inset-y-0 left-0 z-50 w-[min(288px,calc(100vw-env(safe-area-inset-left)-1rem))] max-w-[100vw] border-r shadow-2xl",
          "animate-in slide-in-from-left duration-200 motion-reduce:animate-none"
        )
      : cn(
          "sticky top-0 h-[100dvh] shrink-0 border-r shadow-sm transition-[width] duration-200 ease-out",
          collapsed ? "w-[4.25rem]" : "w-60 lg:w-64"
        )
  );

  if (overlay) {
    return (
      <>
        {!mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={cn(
              "fixed z-50 flex h-11 w-11 items-center justify-center rounded-xl",
              "border border-border/80 bg-background/90 text-foreground shadow-lg backdrop-blur-md",
              "transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))]"
            )}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" strokeWidth={2} />
          </button>
        )}
        {mobileOpen && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] transition-opacity motion-reduce:backdrop-blur-none"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            />
            <aside
              className={asideClass}
              style={{
                paddingLeft: "env(safe-area-inset-left)",
                paddingBottom: "env(safe-area-inset-bottom)",
              }}
            >
              {sidebarContent}
            </aside>
          </>
        )}
      </>
    );
  }

  return <aside className={asideClass}>{sidebarContent}</aside>;
}
