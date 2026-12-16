import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CheckCheck,
  ChevronDown,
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
  User as UserIcon,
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

function getInitials(name?: string | null): string {
  const parts = (name || "LT").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "LT").slice(0, 2).toUpperCase();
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
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const notifWrapRef = useRef<HTMLDivElement | null>(null);
  const profileWrapRef = useRef<HTMLDivElement | null>(null);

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

  // Dismiss popovers on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifOpen && notifWrapRef.current && !notifWrapRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileMenuOpen && profileWrapRef.current && !profileWrapRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen, profileMenuOpen]);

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
    { to: "/notifications", label: "Notifications", icon: Bell, count: unreadCount },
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

  const renderNavLink = (item: {
    to: string;
    label: string;
    icon: typeof Home;
    count?: number;
  }) => {
    const Icon = item.icon;
    const active = isRouteActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setMobileNavOpen(false)}
        className={`relative flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all no-underline ${
          active
            ? "bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 text-white shadow-sm"
            : "text-slate-600 hover:text-blue-700 hover:bg-blue-50/75"
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon size={17} className={active ? "text-white shrink-0" : "text-slate-400 shrink-0"} />
          <span className="truncate">{item.label}</span>
        </span>
        {item.count && item.count > 0 ? (
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
              active ? "bg-white/25 text-white" : "bg-blue-100 text-blue-700"
            }`}
          >
            {item.count}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      {/* Luminous Bright Porcelain Enterprise Sidebar */}
      <aside
        className={`${
          mobileNavOpen ? "fixed inset-y-0 left-0 z-50 flex" : "hidden lg:flex"
        } w-64 shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between bg-white/95 backdrop-blur-md border-r border-slate-200/90 p-4 text-slate-800 shadow-[4px_0_24px_-14px_rgba(37,99,235,0.12)]`}
      >
        <div className="space-y-5 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between px-2 py-2 rounded-2xl bg-gradient-to-r from-blue-50/90 via-cyan-50/70 to-emerald-50/90 border border-blue-200/60">
            <Link to="/" className="flex items-center gap-2.5 no-underline" onClick={() => setMobileNavOpen(false)}>
              <div
                className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 via-teal-600 to-emerald-500 grid place-items-center text-white shadow-sm"
                aria-hidden="true"
              >
                <Compass size={17} />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 leading-tight tracking-tight">
                  LandTrace AI
                </div>
                <div className="text-[11px] text-blue-700 font-semibold">
                  Land Intelligence
                </div>
              </div>
            </Link>
            <button
              type="button"
              className="lg:hidden p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
              aria-label="Close navigation menu"
              onClick={() => setMobileNavOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <nav aria-label="Dashboard navigation" className="space-y-4">
            <div className="space-y-1">{workspaceNav.map(renderNavLink)}</div>

            <div className="pt-3 border-t border-slate-100">
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Intelligence &amp; GIS
              </div>
              <div className="space-y-1">{toolsNav.map(renderNavLink)}</div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Support &amp; Account
              </div>
              <div className="space-y-1">{accountNav.map(renderNavLink)}</div>
            </div>

            {authorityNav.length > 0 ? (
              <div className="pt-3 border-t border-slate-100">
                <div className="px-3 mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Administration
                </div>
                <div className="space-y-1">{authorityNav.map(renderNavLink)}</div>
              </div>
            ) : null}
          </nav>
        </div>

        {/* Sidebar Identity & Session Footer */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-3">
          {health?.database ? (
            <div className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-emerald-50 via-cyan-50/70 to-blue-50 border border-emerald-200/80 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {health.database.postgis_enabled
                  ? `PostGIS ${health.database.postgis_version || "Live"}`
                  : health.database.backend.toUpperCase()}
              </span>
              <span className="font-mono text-[10px] font-semibold text-blue-700">
                SRID {health.database.default_srid}
              </span>
            </div>
          ) : null}

          <div className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="text-[10.5px] font-bold text-blue-700 uppercase tracking-wider">
              {role.replace("_", " ")}
            </div>
            <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
              {user?.district || "Jurisdiction"}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {user?.state || "India"} · Verified Session
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshUserSession()}
              title="Refresh Session"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-blue-400 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <LogOut size={12} />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lt-survey-grid">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 flex-wrap">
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
                <div className="flex items-center gap-1 text-[11.5px] text-slate-500 mb-0.5">
                  <Link to="/dashboard" className="hover:text-emerald-700 font-medium">
                    Home
                  </Link>
                  <ChevronRight size={12} />
                  <span className="text-slate-700 font-semibold">{breadcrumb}</span>
                </div>
              ) : null}
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-lg md:text-xl font-bold text-slate-900 leading-tight">{title}</h1>
                <Badge variant={accentVariant === "gold" ? "gold" : accentVariant}>
                  {role.replace("_", " ").toUpperCase()}
                </Badge>
              </div>
              <p className="text-xs md:text-[13px] text-slate-500 mt-0.5 leading-snug">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {health?.database ? (
              <span
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800"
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
              <HelpCircle size={14} className="text-emerald-700" />
              <span>Guide</span>
            </button>

            {/* Notifications Bell Popover */}
            <div className="relative" ref={notifWrapRef}>
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notifOpen}
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className="lt-btn lt-btn--secondary lt-btn--sm relative"
              >
                <Bell size={14} className="text-slate-600" />
                {unreadCount > 0 ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-elevated z-50 overflow-hidden lt-page-enter">
                  <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Notifications ({notifications.length})
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck size={12} />
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-5 text-xs text-slate-500 text-center">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 text-xs space-y-1 ${
                            item.is_read ? "bg-white text-slate-500" : "bg-emerald-50/45"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900">{item.title}</span>
                            {!item.is_read ? (
                              <button
                                type="button"
                                onClick={() => void handleMarkNotificationRead(item.id)}
                                className="text-xs font-semibold text-emerald-700 hover:underline shrink-0"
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
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              ) : null}
            </div>

            {/* User Profile Menu Dropdown */}
            <div className="relative" ref={profileWrapRef}>
              <button
                type="button"
                aria-label="User profile menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-colors text-xs"
              >
                <span className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-600 to-emerald-500 text-white font-bold text-[10px] grid place-items-center">
                  {getInitials(user?.full_name)}
                </span>
                <span className="hidden sm:inline font-semibold text-slate-800 max-w-[110px] truncate">
                  {user?.full_name || "Account"}
                </span>
                <ChevronDown size={13} className="text-slate-500" />
              </button>

              {profileMenuOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-elevated z-50 overflow-hidden lt-page-enter">
                  <div className="p-3.5 border-b border-slate-100 bg-slate-50/70">
                    <div className="text-xs font-bold text-slate-900 truncate">{user?.full_name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                    <div className="mt-1.5">
                      <Badge variant="emerald">{role.replace("_", " ").toUpperCase()}</Badge>
                    </div>
                  </div>
                  <div className="p-1.5 space-y-0.5 text-xs">
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                    >
                      <UserIcon size={14} className="text-slate-500" />
                      Profile &amp; Settings
                    </Link>
                    <Link
                      to="/assistant"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                    >
                      <Bot size={14} className="text-emerald-600" />
                      AI Land Assistant
                    </Link>
                    <Link
                      to="/how-it-works"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
                    >
                      <BookOpen size={14} className="text-slate-500" />
                      How LandTrace AI Works
                    </Link>
                  </div>
                  <div className="p-1.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 text-left"
                    >
                      <LogOut size={14} />
                      Sign Out
                    </button>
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
              ? "w-full px-4 sm:px-5 py-5 pb-24 space-y-5 lt-page-enter"
              : "w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6 lt-page-enter"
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
