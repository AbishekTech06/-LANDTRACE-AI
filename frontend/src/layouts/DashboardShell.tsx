import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CheckCheck,
  ChevronRight,
  Compass,
  FileCheck2,
  FolderKanban,
  HelpCircle,
  Home,
  Layers,
  LogOut,
  Map as MapIcon,
  Menu,
  RefreshCw,
  ScanText,
  Settings,
  Shield,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AiAssistantWidget } from "../components/assistant/AiAssistantWidget";
import { Badge } from "../components/design-system";
import { FirstLoginGuideModal } from "../components/onboarding/FirstLoginGuideModal";
import { useAuth } from "../context/AuthContext";
import {
  fetchHealth,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type HealthResponse,
  type NotificationItem,
} from "../services/api";

export interface DashboardShellProps {
  title: string;
  subtitle: string;
  breadcrumb?: string;
  accentVariant?: "emerald" | "gold" | "cyan";
  actions?: ReactNode;
  children: ReactNode;
  fullBleed?: boolean;
}

export function DashboardShell({
  title,
  subtitle,
  breadcrumb,
  accentVariant = "emerald",
  actions,
  children,
  fullBleed = false,
}: DashboardShellProps) {
  const { user, accessToken, logout, refreshUserSession } = useAuth();
  const location = useLocation();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const role = user?.role ?? "citizen";
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!user?.id) return;
    try {
      const storageKey = `landtrace_onboarding_seen_v1_${user.id}`;
      if (!window.localStorage.getItem(storageKey)) {
        setGuideOpen(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [user?.id]);

  const handleCloseGuide = (dontShowAgain = true) => {
    setGuideOpen(false);
    if (dontShowAgain && user?.id) {
      try {
        window.localStorage.setItem(`landtrace_onboarding_seen_v1_${user.id}`, "1");
      } catch {
        // Ignore storage error
      }
    }
  };

  const loadShellTelemetry = useCallback(async () => {
    try {
      const h = await fetchHealth();
      setHealth(h);
    } catch {
      // Ignore transient errors
    }
    if (accessToken) {
      try {
        const res = await fetchNotifications(accessToken);
        setNotifications(res.items ?? []);
      } catch {
        // Ignore transient errors
      }
    }
  }, [accessToken]);

  useEffect(() => {
    void loadShellTelemetry();
  }, [loadShellTelemetry]);

  const handleMarkNotificationRead = async (id: number) => {
    if (!accessToken) return;
    try {
      await markNotificationRead(accessToken, id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    if (!accessToken) return;
    try {
      await markAllNotificationsRead(accessToken);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore transient error
    }
  };

  const workspaceNav = [
    { to: "/dashboard", label: "Home", icon: Home },
    { to: "/citizen", label: "Citizen Portfolio", icon: FolderKanban },
    { to: "/land-records", label: "Land Records", icon: Layers },
  ];

  const toolsNav = [
    { to: "/documents/upload", label: "Document Intelligence", icon: ScanText },
    { to: "/gis-map", label: "GIS Explorer", icon: MapIcon },
    { to: "/analytics", label: "Land Analytics", icon: BarChart3 },
    { to: "/workbench", label: "Spatial Workbench", icon: SlidersHorizontal },
    { to: "/assistant", label: "AI Land Assistant", icon: Bot },
  ];

  const accountNav = [
    { to: "/notifications", label: "Notifications", icon: Bell },
    { to: "/profile", label: "Profile & Settings", icon: Settings },
    { to: "/how-it-works", label: "How It Works", icon: BookOpen },
  ];

  const authorityNav = [
    ...(role === "revenue_officer" || role === "administrator"
      ? [{ to: "/officer", label: "Verification Desk", icon: FileCheck2 }]
      : []),
    ...(role === "administrator"
      ? [{ to: "/admin", label: "Admin Control", icon: Shield }]
      : []),
  ];

  const isRouteActive = (to: string) => {
    if (to === "/documents/upload") return location.pathname.startsWith("/documents");
    if (to === "/land-records") return location.pathname.startsWith("/land-records");
    return location.pathname === to;
  };

  const renderNavLink = (item: { to: string; label: string; icon: typeof Home }) => {
    const Icon = item.icon;
    const active = isRouteActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileNavOpen(false)}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
          active
            ? "bg-emerald-600 text-white"
            : "text-slate-300 hover:text-white hover:bg-slate-800/80"
        }`}
      >
        <Icon size={17} className={active ? "text-white" : "text-slate-400"} />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Deep Navy Enterprise Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? "fixed inset-y-0 left-0 z-50 flex" : "hidden lg:flex"
        } w-64 shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between bg-[#0f172a] border-r border-slate-800 p-4 text-slate-100`}
      >
        <div className="space-y-6 overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <Link to="/" className="flex items-center gap-2.5" onClick={() => setMobileNavOpen(false)}>
              <div className="w-8 h-8 rounded-lg bg-emerald-600 grid place-items-center text-white" aria-hidden="true">
                <Compass size={17} />
              </div>
              <div>
                <div className="text-sm font-bold text-white leading-tight">LandTrace AI</div>
                <div className="text-[11px] text-slate-400">Land Intelligence</div>
              </div>
            </Link>
            <button
              type="button"
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white"
              aria-label="Close navigation menu"
              onClick={() => setMobileNavOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <nav aria-label="Dashboard navigation" className="space-y-4">
            <div className="space-y-1">{workspaceNav.map(renderNavLink)}</div>

            <div className="pt-3 border-t border-slate-800">
              <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Intelligence & GIS
              </div>
              <div className="space-y-1">{toolsNav.map(renderNavLink)}</div>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Support & Account
              </div>
              <div className="space-y-1">{accountNav.map(renderNavLink)}</div>
            </div>

            {authorityNav.length > 0 ? (
              <div className="pt-3 border-t border-slate-800">
                <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Administration
                </div>
                <div className="space-y-1">{authorityNav.map(renderNavLink)}</div>
              </div>
            ) : null}
          </nav>
        </div>

        {/* User Footer */}
        <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
          <div className="px-1">
            <div className="text-xs font-medium text-emerald-400 uppercase">
              {role.replace("_", " ")}
            </div>
            <div className="text-sm font-semibold text-white truncate mt-0.5">
              {user?.full_name}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {user?.district}, {user?.state}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshUserSession()}
              title="Refresh Session"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800/70 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw size={12} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800 text-xs font-medium text-white hover:bg-slate-700"
            >
              <LogOut size={12} />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area — starts directly under header with zero vertical gap */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="inline-flex lg:hidden items-center justify-center p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu size={16} />
            </button>
            <div className="min-w-0">
              {breadcrumb ? (
                <div className="flex items-center gap-1 text-xs text-slate-500 mb-0.5">
                  <Link to="/dashboard" className="hover:text-slate-800">Home</Link>
                  <ChevronRight size={12} />
                  <span className="text-slate-700 font-medium">{breadcrumb}</span>
                </div>
              ) : null}
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-lg md:text-xl font-bold text-slate-900 truncate">{title}</h1>
                <Badge variant={accentVariant === "gold" ? "amber" : accentVariant}>
                  {role.replace("_", " ").toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs md:text-sm text-slate-500 truncate">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {health?.database ? (
              <span
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800"
                title={health.database.url_redacted}
              >
                <Activity size={13} className="text-emerald-600" />
                {health.database.postgis_enabled
                  ? `PostGIS ${health.database.postgis_version || "Active"}`
                  : health.database.backend.toUpperCase()}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="lt-btn lt-btn--secondary lt-btn--sm"
              title="Open Quick Start Guide"
            >
              <HelpCircle size={14} className="text-slate-600" />
              <span>Guide</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="lt-btn lt-btn--secondary lt-btn--sm"
              >
                <Bell size={14} className="text-slate-600" />
                {unreadCount > 0 ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Notifications ({notifications.length})
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="text-xs text-emerald-700 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck size={12} />
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 text-xs space-y-1 ${
                            item.is_read ? "bg-white text-slate-500" : "bg-emerald-50/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900">{item.title}</span>
                            {!item.is_read ? (
                              <button
                                type="button"
                                onClick={() => void handleMarkNotificationRead(item.id)}
                                className="text-xs text-emerald-700 hover:underline shrink-0"
                              >
                                Mark read
                              </button>
                            ) : null}
                          </div>
                          <p className="text-slate-600 leading-relaxed">{item.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="px-4 py-2 border-t border-slate-200 bg-slate-50 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {actions}
          </div>
        </header>

        <main
          className={
            fullBleed
              ? "w-full px-5 py-5 pb-20 space-y-5"
              : "w-full max-w-[1400px] mx-auto px-5 py-6 pb-20 space-y-6"
          }
        >
          {children}
        </main>
      </div>

      <FirstLoginGuideModal
        open={guideOpen}
        userName={user?.full_name}
        onClose={handleCloseGuide}
      />

      {location.pathname !== "/assistant" ? <AiAssistantWidget /> : null}
    </div>
  );
}
