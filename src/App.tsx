import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RealtimeAuthBridge } from "@/components/RealtimeAuthBridge";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { AuthGuard, RequireAuth, RequireManager, RequireAdmin } from "@/components/auth/AuthGuard";
import { RequireSuperAdmin } from "@/components/auth/RequireSuperAdmin";
import { AuthRedirect } from "@/components/auth/AuthRedirect";
import { SuperAdminLayout } from "@/components/admin/SuperAdminLayout";
import { TenantProvider } from "@/context/TenantContext";
import { BarProvider } from "@/context/BarContext";
import { SubscriptionProvider } from "@/context/SubscriptionContext";
import { BranchProvider } from "@/context/BranchContext";
import { SyncProvider } from "@/context/SyncContext";
import { LanguageProvider } from "@/lib/i18n";
import Billing from "./pages/Billing";
import PaymentStatus from "./pages/PaymentStatus";
import Dashboard from "./pages/Dashboard";
import Tables from "./pages/TablesMinimal";
import Menu from "./pages/Menu";
import Orders from "./pages/Orders";
import QRCodes from "./pages/QRCodes";
import Staff from "./pages/Staff";
import Reports from "./pages/Reports";

import Settings from "./pages/Settings";
import Branches from "./pages/Branches";
import Scan from "./pages/customer/Scan";
import BrowseRooms from "./pages/customer/BrowseRooms";
import CustomerOrder from "./pages/customer/CustomerOrder";
import CustomerRoomOrder from "./pages/customer/CustomerRoomOrder";
import Login from "./pages/Login";
import JoinInvite from "./pages/JoinInvite";
import ResetPassword from "./pages/ResetPassword";
import LandingPage from "./pages/LandingPage";
import Demo from "./pages/Demo";
import BarDisplay from "./pages/BarDisplay";
import Onboarding from "./pages/Onboarding";
import NotFound from "./pages/NotFound";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminTenants from "./pages/admin/AdminTenants";
import AdminSubscriptions from "./pages/admin/AdminSubscriptions";
import AdminStaff from "./pages/admin/AdminStaff";
import AdminInventory from "./pages/admin/AdminInventory";
import AdminPlans from "./pages/admin/AdminPlans";
import AdminMenuInsights from "./pages/admin/AdminMenuInsights";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <RealtimeAuthBridge />
      <TenantProvider>
        <SyncProvider>
        <BarProvider>
          <SubscriptionProvider>
            <BranchProvider>
              <LanguageProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              {/* Public marketing & customer */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/login" element={<Login />} />
              <Route path="/join" element={<JoinInvite />} />
              <Route path="/join/:token" element={<JoinInvite />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/scan" element={<Scan />} />
              <Route path="/rooms" element={<BrowseRooms />} />
              <Route path="/t/:tableId" element={<CustomerOrder />} />
              <Route path="/order/:tableId" element={<CustomerOrder />} />
              <Route path="/r/:roomId" element={<CustomerRoomOrder />} />
              <Route path="/bar" element={<BarDisplay />} />

              {/* Payment status page (requires auth but no tenant) */}
              <Route 
                path="/payment-status" 
                element={
                  <RequireAuth requireTenant={false}>
                    <PaymentStatus />
                  </RequireAuth>
                } 
              />

              {/* Smart redirect for authenticated users */}
              <Route path="/app" element={<AuthRedirect />} />

              {/* Authenticated, no tenant required */}
              <Route
                path="/onboarding"
                element={
                  <RequireAuth requireTenant={false}>
                    <Onboarding />
                  </RequireAuth>
                }
              />

              {/* Staff dashboard (requires auth + tenant + active subscription) */}
              <Route
                element={
                  <AuthGuard>
                    <AppLayout />
                  </AuthGuard>
                }
              >
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/orders" element={<Orders />} />
                <Route path="/tables" element={
                  <RequireManager>
                    <Tables />
                  </RequireManager>
                } />
                <Route path="/menu" element={
                  <RequireManager>
                    <Menu />
                  </RequireManager>
                } />
                <Route path="/qr-codes" element={
                  <RequireManager>
                    <QRCodes />
                  </RequireManager>
                } />
                <Route path="/staff" element={
                  <RequireAdmin>
                    <Staff />
                  </RequireAdmin>
                } />
                <Route path="/reports" element={
                  <RequireManager>
                    <Reports />
                  </RequireManager>
                } />

                <Route path="/settings" element={
                  <RequireManager>
                    <Settings />
                  </RequireManager>
                } />
                <Route path="/branches" element={
                  <RequireManager>
                    <Branches />
                  </RequireManager>
                } />
                <Route path="/billing" element={
                  <RequireManager>
                    <Billing />
                  </RequireManager>
                } />
              </Route>

              {/* Super admin section */}
              <Route
                element={
                  <RequireSuperAdmin>
                    <SuperAdminLayout />
                  </RequireSuperAdmin>
                }
              >
                <Route path="/admin" element={<AdminOverview />} />
                <Route path="/admin/tenants" element={<AdminTenants />} />
                <Route path="/admin/subscriptions" element={<AdminSubscriptions />} />
                <Route path="/admin/staff" element={<AdminStaff />} />
                <Route path="/admin/menu-insights" element={<AdminMenuInsights />} />
                <Route path="/admin/inventory" element={<AdminInventory />} />
                <Route path="/admin/plans" element={<AdminPlans />} />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
          </LanguageProvider>
            </BranchProvider>
          </SubscriptionProvider>
        </BarProvider>
        </SyncProvider>
      </TenantProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
