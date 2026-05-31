import { Outlet, Link } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { useSubscription } from "@/context/SubscriptionContext";
import { useWorkspaceQuerySync } from "@/hooks/use-workspace-query-sync";
import { useAutoSyncOnReconnect } from "@/hooks/use-auto-sync";
import { AlertTriangle, Clock } from "lucide-react";
import { OfflineBanner } from "@/components/OfflineBanner";

export function AppLayout() {
  const { isLocked, isTrial, daysLeft, plan } = useSubscription();
  useWorkspaceQuerySync();
  useAutoSyncOnReconnect();
  return (
    <div className="flex min-h-screen w-full bg-background">
      <OfflineBanner />
      <AppSidebar />
      <div className="flex flex-col flex-1 min-w-0">
        <TopBar />
        {isLocked && (
          <Link
            to="/billing"
            className="bg-destructive text-destructive-foreground px-4 py-2 text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-destructive/90"
          >
            <AlertTriangle className="h-4 w-4" />
            Subscription expired — premium features are locked. <span className="underline font-semibold">Renew now</span>
          </Link>
        )}
        {!isLocked && isTrial && daysLeft <= 5 && (
          <Link
            to="/billing"
            className="bg-warning/15 text-warning border-b border-warning/30 px-4 py-1.5 text-xs flex items-center justify-center gap-2 hover:bg-warning/25"
          >
            <Clock className="h-3.5 w-3.5" />
            Trial ends in {daysLeft} day{daysLeft === 1 ? "" : "s"}. <span className="underline font-semibold">Upgrade {plan.name === "Free Trial" ? "now" : ""}</span>
          </Link>
        )}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
