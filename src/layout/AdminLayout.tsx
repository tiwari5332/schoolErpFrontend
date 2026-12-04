import { Suspense } from "react";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import { SidebarProvider } from "../components/ui/sidebar";
import { Sidebar } from "./components/Sidebar";
import { DashboardHeader } from "./components/HeaderComponent";
import { ToastContainer } from "../components/ui/Toast";
import { getStoredAuthToken } from "../utils/authStorage";
import AuthPageSkelton from "@/components/Loaders/AuthPageSkelton";

const menuItems = [
  { id: 'overview', label: 'Dashboard' },
  { id: 'students', label: 'Students' },
  { id: 'teachers', label: 'Staff' },
  { id: 'admins', label: 'Administrators' },
];

const getActiveMenuColor = () => {
  return 'indigo';
};

export function AdminLayout() {
  const { pathname } = useLocation();
  const getActiveSection = () => {
    if (pathname.includes('students')) return 'students';
    if (pathname.includes('teachers')) return 'teachers';
    if (pathname.includes('admins')) return 'admins';
    return 'overview';
  };

  const activeSection = getActiveSection();

  // Authentication check
  const authToken = getStoredAuthToken();
  if (!authToken) {
    return <Navigate to="/login" replace />;
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <Sidebar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <DashboardHeader
            activeSection={activeSection}
            menuItems={menuItems}
            getActiveMenuColor={getActiveMenuColor}
          />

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