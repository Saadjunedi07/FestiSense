import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  CheckCircle2,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Navigation,
  RefreshCw,
  Search,
  Settings,
  TrendingUp,
  X,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { ASSETS } from "../data/initialState";
import { NavPageId } from "../types/festisense";

interface NavItem {
  id: NavPageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "map", label: "Live Crowd Map", icon: MapIcon },
  { id: "prediction", label: "Crowd Prediction", icon: TrendingUp },
  { id: "routes", label: "Smart Route Planner", icon: Navigation },
  { id: "agent", label: "AI Festival Agent", icon: Bot },
  { id: "incidents", label: "Incident Management", icon: AlertTriangle },
  { id: "analytics", label: "Analytics & Reports", icon: BarChart3 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    globalSearch,
    setGlobalSearch,
    unreadCount,
    settings,
    zones,
    incidents,
    notifications,
    setSelectedZoneId,
    setSelectedIncidentId,
    setSelectedNotificationId,
    toasts,
    dismissToast,
    isSimulatedData,
    apiStatus,
    apiError,
    lastSyncLabel,
    hasHydrated,
    triggerManualSync,
  } = useFestiSense();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      page: NavPageId;
      onSelect: () => void;
    }> = [];

    zones
      .filter(
        (z) =>
          z.name.toLowerCase().includes(q) ||
          z.code.toLowerCase().includes(q) ||
          z.shortName.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((z) => {
        results.push({
          id: z.id,
          title: z.name,
          subtitle: `Zone ${z.code} · ${Math.round((z.occupancy / z.capacity) * 100)}% capacity`,
          page: "map",
          onSelect: () => {
            setSelectedZoneId(z.id);
            setActivePage("map");
          },
        });
      });

    incidents
      .filter(
        (inc) =>
          inc.id.toLowerCase().includes(q) ||
          inc.type.toLowerCase().includes(q) ||
          inc.zone.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((inc) => {
        results.push({
          id: inc.id,
          title: `${inc.id} · ${inc.type}`,
          subtitle: `${inc.zone} · ${inc.status}`,
          page: "incidents",
          onSelect: () => {
            setSelectedIncidentId(inc.id);
            setActivePage("incidents");
          },
        });
      });

    notifications
      .filter(
        (n) =>
          !n.dismissed &&
          (n.title.toLowerCase().includes(q) || n.affectedZone.toLowerCase().includes(q))
      )
      .slice(0, 2)
      .forEach((n) => {
        results.push({
          id: n.id,
          title: n.title,
          subtitle: `${n.category} · ${n.timestamp}`,
          page: "notifications",
          onSelect: () => {
            setSelectedNotificationId(n.id);
            setActivePage("notifications");
          },
        });
      });

    return results;
  }, [
    globalSearch,
    zones,
    incidents,
    notifications,
    setSelectedZoneId,
    setSelectedIncidentId,
    setSelectedNotificationId,
    setActivePage,
  ]);

  const handleNavClick = (id: NavPageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#0c1322] text-[#dce2f8]">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed left-0 top-0 bottom-0 z-50 w-64 bg-[#191f2f] border-r border-[#434655] flex flex-col p-4 transition-transform duration-200 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex items-center justify-between mb-6 px-1">
          <button
            type="button"
            onClick={() => handleNavClick("overview")}
            className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-[#4cd7f6] rounded-lg"
          >
            <img
              src={ASSETS.logo}
              alt="FestiSense emblem"
              className="w-10 h-10 rounded-xl object-cover border border-[#434655]"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-[19px] font-bold tracking-tight text-[#dbe1ff] leading-tight whitespace-nowrap">
                FestiSense
              </h1>
              <p className="text-[11px] font-medium text-[#c3c6d7] tracking-wide whitespace-nowrap">
                Command Center
              </p>
            </div>
          </button>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#2e3545]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 flex flex-col gap-1 overflow-y-auto pr-0.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-[#2563eb] text-[#eeefff] font-semibold shadow-sm"
                    : "text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#2e3545]"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === "notifications" && unreadCount > 0 && (
                  <span
                    className={`tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isActive ? "bg-[#0c1322]/40 text-[#eeefff]" : "bg-[#2e3545] text-[#4cd7f6]"
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 mt-3 border-t border-[#434655] flex items-center gap-3 px-1">
          <img
            src={ASSETS.avatarVance}
            alt="S. Vance, Lead Ops Commander"
            className="w-9 h-9 rounded-full object-cover border border-[#4cd7f6]/50 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#dce2f8] truncate">S. Vance</p>
            <p className="text-[11px] text-[#4cd7f6] truncate">Lead Ops Commander</p>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0 min-h-screen">
        {/* TopAppBar */}
        <header className="sticky top-0 z-30 bg-[#0c1322]/95 backdrop-blur-md border-b border-[#434655] px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2">
              <h2 className="text-[16px] lg:text-[18px] font-semibold text-[#dce2f8] truncate">
                {settings.eventZoneTitle}
              </h2>
              {isSimulatedData && (
                <span className="shrink-0 rounded-md border border-[#4cd7f6]/40 bg-[#151b2b] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#4cd7f6]">
                  Simulated Data{apiStatus === "refreshing" || apiStatus === "loading" ? " · Syncing" : ""}
                </span>
              )}
              <span className="hidden xl:inline-block shrink-0 text-[11px] text-[#8d90a0] tabular-nums">
                {lastSyncLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void triggerManualSync()}
              disabled={apiStatus === "loading" || apiStatus === "refreshing"}
              aria-label="Sync simulated backend telemetry"
              title={lastSyncLabel}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#191f2f] border border-[#434655] text-[12px] text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#4cd7f6] ${
                  apiStatus === "loading" || apiStatus === "refreshing" ? "animate-spin" : ""
                }`}
              />
              <span className="hidden md:inline">Sync</span>
            </button>
            {/* Global Search */}
            <div className="relative hidden lg:block">
              <Search className="w-4 h-4 text-[#8d90a0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder="Search sectors, incidents, alerts..."
                className="w-64 bg-[#151b2b] border border-[#434655] rounded-xl pl-9 pr-3 py-1.5 text-[13px] text-[#dce2f8] placeholder-[#8d90a0] focus:outline-none focus:border-[#4cd7f6] transition-colors"
              />
              {searchFocused && globalSearch.trim().length > 0 && (
                <div className="absolute right-0 mt-2 w-80 bg-[#191f2f] border border-[#434655] rounded-xl shadow-xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-[12px] text-[#8d90a0]">
                      No matching zones, incidents, or alerts.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#434655]/60">
                      {searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onMouseDown={() => {
                            res.onSelect();
                            setGlobalSearch("");
                          }}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-[#232a3a] transition-colors"
                        >
                          <p className="text-[13px] font-medium text-[#dce2f8] truncate">{res.title}</p>
                          <p className="text-[11px] text-[#c3c6d7] truncate">{res.subtitle}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActivePage("notifications")}
              aria-label="Open notifications center"
              className="relative p-2 rounded-xl bg-[#191f2f] border border-[#434655] text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a] transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#2563eb] text-[#eeefff] text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActivePage("settings")}
              aria-label="Operator settings"
              className="hidden sm:flex items-center gap-2 pl-3 border-l border-[#434655] cursor-pointer"
            >
              <img
                src={ASSETS.avatarVance}
                alt="Operator profile"
                className="w-8 h-8 rounded-full object-cover border border-[#434655]"
                referrerPolicy="no-referrer"
              />
            </button>
          </div>
        </header>

        {apiStatus === "loading" && !hasHydrated && (
          <div className="bg-[#151b2b] border-b border-[#434655] px-4 lg:px-6 py-2 flex items-center justify-between gap-3 text-[12px] text-[#c3c6d7]">
            <span className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 text-[#4cd7f6] animate-spin shrink-0" />
              <span>Hydrating simulated festival telemetry from shared backend...</span>
            </span>
            <span className="text-[#4cd7f6] font-mono text-[11px]">API v1</span>
          </div>
        )}

        {apiStatus === "error" && apiError && (
          <div
            role="alert"
            className="bg-[#93000a]/25 border-b border-[#ffb4ab]/40 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#ffdad6]"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#ffb4ab] shrink-0" />
              <span>
                Shared API sync issue: {apiError}
                {hasHydrated ? " Showing last synced data." : " Showing fallback preview until connection succeeds."}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void triggerManualSync()}
              className="px-3 py-1 rounded-lg bg-[#93000a]/60 hover:bg-[#93000a] text-[#ffdad6] font-semibold border border-[#ffb4ab]/40 cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        )}

        {/* Active View Content */}
        <div className="flex-1 flex flex-col min-w-0">{children}</div>
      </div>

      {/* Live Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto bg-[#191f2f] border border-[#434655] rounded-xl p-3.5 shadow-xl flex items-start gap-3"
            >
              <CheckCircle2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  toast.tone === "error"
                    ? "text-[#ffb4ab]"
                    : toast.tone === "warning"
                    ? "text-amber-400"
                    : "text-[#4cd7f6]"
                }`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-[#dce2f8]">{toast.title}</p>
                {toast.detail && (
                  <p className="text-[12px] text-[#c3c6d7] mt-0.5">{toast.detail}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#8d90a0] hover:text-[#dce2f8]"
                aria-label="Dismiss alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
