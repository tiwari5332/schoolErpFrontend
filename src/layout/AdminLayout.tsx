import { Suspense, useEffect } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { SidebarProvider } from "../components/ui/sidebar";
import { Sidebar } from "./components/Sidebar";
import { DashboardHeader } from "./components/HeaderComponent";
import { ToastContainer } from "../components/ui/Toast";
import { getStoredAuthToken } from "../utils/authStorage";
import useAppStore, { useSchoolStore } from "@/store";
import { ROUTES } from "@/shared/constants/routes";
import AuthPageSkelton from "@/components/Loaders/AuthPageSkelton";

export function AdminLayout() {
  const storeToken = useAppStore((s) => s.token);
  const mustChangePassword = useAppStore((s) => s.mustChangePassword);
  const authToken = storeToken || getStoredAuthToken();

  useEffect(() => {
    if (!authToken) return;
    useSchoolStore.getState().fetchMeOnce().catch(() => {});
  }, [authToken]);

  if (!authToken) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  if (mustChangePassword) {
    return <Navigate to={ROUTES.CHANGE_PASSWORD} replace />;
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <Sidebar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <DashboardHeader />

          <main className="flex-1 overflow-auto p-6">
            <Suspense fallback={<AuthPageSkelton />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      <ToastContainer position="top-right" />
    </SidebarProvider>
  );
}

export default AdminLayout;
