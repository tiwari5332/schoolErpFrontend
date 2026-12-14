import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import useAppStore, { useSchoolStore } from "@/store";
import httpClient, { isCancelledError } from "@/api/httpClient";
import authService from "@/api/services/authService";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Bell,
  Calendar,
  User,
  Settings,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Info,
  BookOpen,
  X,
  FileSpreadsheet,
  UploadCloud,
  ExternalLink,
  GraduationCap,
  Users,
  Wallet,
  CheckSquare,
  Sparkles,
  Banknote,
} from "lucide-react";
import { LocalStorageSync } from "../../services/LocalStorageSync";
import { SessionDropdown, NotCurrentSessionBanner } from "../../features/academic-sessions";
import { ROUTES } from "@/shared/constants/routes";
import { ROUTE_PERMISSIONS } from "@/shared/utils/permissions";
import { usePermission } from "@/shared/hooks/usePermission";

function getGreeting(): string {
  const hours = new Date().getHours();
  if (hours < 12) return "Good Morning";
  if (hours < 17) return "Good Afternoon";
  return "Good Evening";
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type: "success" | "warning" | "info" | "alert";
  time: string;
  read: boolean;
}

function NotificationIcon({ type }: { type: Notification["type"] }) {
  const config = {
    success: { icon: CheckCircle2, bg: "bg-emerald-100", color: "text-emerald-600" },
    warning: { icon: AlertTriangle, bg: "bg-amber-100", color: "text-amber-600" },
    info: { icon: Info, bg: "bg-blue-100", color: "text-blue-600" },
    alert: { icon: AlertTriangle, bg: "bg-rose-100", color: "text-rose-600" },
  };
  const { icon: Icon, bg, color } = config[type];

  return (
    <div className={`h-9 w-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
      <Icon className={`h-4 w-4 ${color}`} />
    </div>
  );
}

interface QuickNavItem {
  title: string;
  category: string;
  path: string;
  icon: any;
  permissions?: readonly string[];
  portalRoles?: readonly string[];
}

const QUICK_NAV_ITEMS: QuickNavItem[] = [
  { title: "Dashboard Overview", category: "Navigation", path: ROUTES.ADMIN_DASHBOARD, icon: BookOpen, permissions: ROUTE_PERMISSIONS.DASHBOARD },
  { title: "HR & Payroll Console", category: "HR & Payroll", path: ROUTES.HR_PAYROLL, icon: Banknote, permissions: ROUTE_PERMISSIONS.HR_PAYROLL },
  { title: "Student Management (Student 360)", category: "Navigation", path: ROUTES.STUDENTS, icon: GraduationCap, permissions: ROUTE_PERMISSIONS.STUDENTS },
  { title: "Faculty & Staff Directory", category: "Navigation", path: ROUTES.TEACHERS, icon: Users, permissions: ROUTE_PERMISSIONS.TEACHERS },
  { title: "Daily Attendance Console", category: "Navigation", path: ROUTES.ATTENDANCE, permissions: ROUTE_PERMISSIONS.ATTENDANCE, icon: CheckSquare },
  { title: "Examinations, Marks & Report Cards", category: "Academics", path: ROUTES.EXAMS, icon: BookOpen, permissions: ROUTE_PERMISSIONS.EXAMS },
  { title: "Fee Management & Collections", category: "Navigation", path: ROUTES.FEES, icon: Wallet, permissions: ROUTE_PERMISSIONS.FEES },
  { title: "Schedule & Master Timetable", category: "Navigation", path: ROUTES.SCHEDULE, icon: Calendar, permissions: ROUTE_PERMISSIONS.SCHEDULE },
  { title: "Communication Hub & Circulars", category: "Navigation", path: ROUTES.COMMUNICATION, icon: Bell, permissions: ROUTE_PERMISSIONS.COMMUNICATION },
  { title: "Reports & Compliance Center", category: "Navigation", path: ROUTES.REPORTS, icon: FileSpreadsheet, permissions: ROUTE_PERMISSIONS.REPORTS },
  { title: "Bulk Upload Engine", category: "Tools", path: ROUTES.BULK_UPLOAD, icon: UploadCloud, permissions: ROUTE_PERMISSIONS.BULK_UPLOAD },
  { title: "Parent Portal (Live View)", category: "Portals", path: ROUTES.PARENT_PORTAL, icon: ExternalLink, portalRoles: ["PARENT"] },
  { title: "Student Portal (Live View)", category: "Portals", path: ROUTES.STUDENT_PORTAL, icon: ExternalLink, portalRoles: ["STUDENT"] },
  { title: "Administrators & RBAC Matrix", category: "Security", path: ROUTES.ADMINS, icon: Settings, permissions: ROUTE_PERMISSIONS.ADMINS },
];

export function DashboardHeader() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const clearSession = useAppStore((s) => s.clearSession);
  const { can, canAny, isSuperAdmin, roleKey, roleName } = usePermission();
  const canViewSettings = canAny(ROUTE_PERMISSIONS.SETTINGS);
  const canViewAcademic = can('academic.view');
  const canViewStudents = can('students.view');
  const canViewStaff = can('staff.view');

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dynamicResults, setDynamicResults] = useState<Array<{ title: string; category: string; path: string; icon: any }>>([]);
  const storeSchoolName = useAppStore((s) => s.user?.schoolName) || '';
  const cachedSchoolName = useSchoolStore((s) => s.profile?.name) || '';
  const schoolName = cachedSchoolName || storeSchoolName;

  const savedProfile = LocalStorageSync.get<{ name?: string }>("edu_trio_admin_profile");
  const profileName = user?.name || savedProfile?.name || "Admin";
  const roleLabel = roleName || user?.roleName || user?.role || "Administrator";

  useEffect(() => {
    const controller = new AbortController();
    if (canViewSettings) {
      useSchoolStore.getState().fetchSchoolProfileOnce().catch(() => {});
    }

    httpClient
      .get<any>("/api/notifications", { params: { pageSize: 20 }, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const items = res.data?.data?.items || res.data?.items || [];
        if (Array.isArray(items)) {
          setNotifications(
            items.map((n: any) => ({
              id: String(n.id),
              title: n.title || "Notification",
              message: n.body || n.message || "",
              type: n.type === "FEE" ? "warning" : n.type === "ALERT" ? "alert" : "info",
              time: n.createdAt ? new Date(n.createdAt).toLocaleString() : "",
              read: Boolean(n.isRead),
            })),
          );
        }
      })
      .catch((err) => {
        if (!isCancelledError(err) && !controller.signal.aborted) {
          setNotifications([]);
        }
      });

    return () => controller.abort();
  }, [location.pathname, canViewSettings]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!isSearchOpen || q.length < 2) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      httpClient
        .get<any>("/api/search", { params: { q, limit: 6 }, signal: controller.signal })
        .then((res) => {
          if (controller.signal.aborted) return;
          const data = res.data?.data || res.data;
          const mapped: Array<{ title: string; category: string; path: string; icon: any }> = [];
          if (canViewStudents) {
            for (const st of data?.students || []) {
              mapped.push({ title: st.title, category: "Students", path: ROUTES.STUDENTS, icon: User });
            }
          }
          if (canViewStaff) {
            for (const sf of data?.staff || []) {
              mapped.push({ title: sf.title, category: "Staff", path: ROUTES.TEACHERS, icon: User });
            }
          }
          setDynamicResults(mapped);
        })
        .catch((err) => {
          if (!isCancelledError(err) && !controller.signal.aborted) {
            setDynamicResults([]);
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isSearchOpen, canViewStudents, canViewStaff]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    httpClient.patch(`/api/notifications/${id}/read`).catch(() => {});
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    httpClient.post("/api/notifications/read-all").catch(() => {});
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const initials =
    profileName
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "AD";

  const permittedQuickNav = QUICK_NAV_ITEMS.filter((item) => {
    if (item.portalRoles) {
      return isSuperAdmin || item.portalRoles.includes(roleKey);
    }
    if (item.permissions) {
      return canAny(item.permissions);
    }
    return true;
  });

  const filteredNav = permittedQuickNav.filter(
    (item) =>
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const displayedDynamicResults = !isSearchOpen || searchQuery.trim().length < 2 ? [] : dynamicResults;
  const searchResults = [...displayedDynamicResults, ...filteredNav];

  return (
    <>
      <header className="relative z-40 border-b border-slate-200/50 bg-white/80 backdrop-blur-lg px-3 sm:px-6 py-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
            <SidebarTrigger className="md:hidden h-8 w-8 text-slate-600" />
            <div className="min-w-0 truncate">
              <h1 className="text-xs sm:text-base font-semibold text-slate-700 truncate">
                {getGreeting()}, <span className="text-indigo-600 font-bold">{profileName}</span>
              </h1>
            </div>
            {canViewAcademic && <NotCurrentSessionBanner />}
          </div>

          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-slate-500 hover:text-slate-800 text-xs transition-colors"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden sm:inline">Search anything...</span>
              <kbd className="hidden sm:inline text-[10px] bg-white border border-slate-200 rounded px-1 text-slate-400 font-mono">
                ⌘K
              </kbd>
            </button>

            {canViewAcademic && <SessionDropdown />}

            <DropdownMenu open={isNotifOpen} onOpenChange={setIsNotifOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="relative rounded-full hover:bg-slate-100 transition-all duration-200">
                  <Bell className="h-4 w-4 text-slate-500" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4.5 w-4.5 min-w-[18px] bg-rose-500 rounded-full text-[10px] font-bold text-white flex items-center justify-center px-1">
                      {unreadCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[380px] p-0 rounded-2xl shadow-2xl border-0 overflow-hidden">
                <div className="px-4 py-3 bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-indigo-600" />
                    <span className="text-sm font-bold text-slate-800">Notifications</span>
                    {unreadCount > 0 && (
                      <Badge className="bg-rose-500 text-white border-0 text-[10px] px-1.5 py-0 h-4">
                        {unreadCount} new
                      </Badge>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        markAllRead();
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 h-7 px-2"
                    >
                      Mark all read
                    </Button>
                  )}
                </div>

                <div className="max-h-[360px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center">
                      <Bell className="h-10 w-10 text-slate-200 mx-auto mb-2" />
                      <p className="text-sm font-medium text-slate-400">No notifications yet</p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() => markAsRead(notif.id)}
                        className={`flex items-start gap-3 px-4 py-3 border-b border-slate-50 hover:bg-slate-50/70 transition-colors relative group ${
                          !notif.read ? "bg-indigo-50/30" : ""
                        }`}
                      >
                        <NotificationIcon type={notif.type} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className={`text-sm font-semibold truncate ${!notif.read ? "text-slate-900" : "text-slate-600"}`}>
                              {notif.title}
                            </p>
                            {!notif.read && <div className="h-2 w-2 rounded-full bg-indigo-500 shrink-0" />}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.message}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{notif.time}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeNotification(notif.id);
                          }}
                          className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-rose-500 hover:bg-rose-50 shrink-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="flex items-center gap-3 pl-3 border-l border-slate-200 hover:opacity-80 transition-opacity cursor-pointer">
                  <div className="text-right">
                    <div className="text-sm font-medium text-slate-700">{profileName}</div>
                    <div className="text-xs text-indigo-600 font-semibold">{roleLabel}</div>
                  </div>
                  <Avatar className="h-10 w-10 ring-2 ring-indigo-100 hover:ring-indigo-300 transition-all duration-200">
                    <AvatarFallback className="gradient-indigo text-white text-sm font-medium">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[240px] rounded-2xl shadow-2xl border-0 p-1.5">
                <DropdownMenuLabel className="px-3 py-2">
                  <p className="text-sm font-semibold text-slate-800">{profileName}</p>
                  <p className="text-xs text-slate-500 font-normal">
                    {roleLabel}{schoolName ? ` • ${schoolName}` : ""}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/admin/profile")} className="gap-2 rounded-xl cursor-pointer">
                  <User className="h-4 w-4 text-slate-500" />
                  My Profile
                </DropdownMenuItem>
                {canViewSettings && (
                  <DropdownMenuItem onClick={() => navigate("/admin/settings")} className="gap-2 rounded-xl cursor-pointer">
                    <Settings className="h-4 w-4 text-slate-500" />
                    School Settings
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    authService.logout().catch(() => {});
                    clearSession();
                    navigate("/login");
                  }}
                  className="gap-2 rounded-xl cursor-pointer text-rose-600 focus:text-rose-600"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
          onClick={() => setIsSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
              <Search className="h-4 w-4 text-slate-400" />
              <Input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search students, staff, or jump to a module..."
                className="border-0 shadow-none focus-visible:ring-0 text-sm px-0"
              />
              <Button variant="ghost" size="sm" onClick={() => setIsSearchOpen(false)} className="h-7 w-7 p-0">
                <X className="h-4 w-4 text-slate-400" />
              </Button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {searchResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No matching results found.</div>
              ) : (
                searchResults.map((item, idx) => {
                  const Icon = item.icon || Sparkles;
                  return (
                    <button
                      key={`${item.path}-${item.title}-${idx}`}
                      onClick={() => {
                        setIsSearchOpen(false);
                        setSearchQuery("");
                        navigate(item.path);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-slate-50 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-semibold text-slate-800">{item.title}</span>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {item.category}
                      </Badge>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
export default DashboardHeader;
