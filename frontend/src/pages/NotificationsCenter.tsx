import { useMemo, useState } from "react";
import { ChevronRight, Eye, Info, Route } from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { NotificationCategory } from "../types/festisense";

type FilterTab = "All" | NotificationCategory;

const TABS: FilterTab[] = [
  "All",
  "Crowd Alerts",
  "Incident Alerts",
  "System Updates",
  "AI Recommendations",
];

export function NotificationsCenter() {
  const {
    notifications,
    selectedNotificationId,
    setSelectedNotificationId,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    deployZoneDiversion,
    setActivePage,
  } = useFestiSense();

  const [activeTab, setActiveTab] = useState<FilterTab>("All");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const visibleNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.dismissed) return false;
        if (unreadOnly && n.read) return false;
        if (activeTab !== "All" && n.category !== activeTab) return false;
        return true;
      }),
    [notifications, activeTab, unreadOnly]
  );

  const selectedNotification = useMemo(
    () =>
      visibleNotifications.find((n) => n.id === selectedNotificationId) ??
      visibleNotifications[0] ??
      null,
    [visibleNotifications, selectedNotificationId]
  );

  const countForTab = (tab: FilterTab) => {
    const activeList = notifications.filter((n) => !n.dismissed);
    if (tab === "All") return activeList.length;
    return activeList.filter((n) => n.category === tab).length;
  };

  return (
    <main className="flex-1 p-5 lg:p-7 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold text-[#dce2f8]">Notification Center</h1>
          <p className="text-[14px] text-[#c3c6d7] mt-0.5">
            Real-time system alerts, crowd telemetry updates, and AI recommendations
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="px-4 py-2 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[13px] font-semibold border border-[#434655] cursor-pointer transition-colors"
          >
            Mark all as read
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly((u) => !u)}
            className={`px-4 py-2 rounded-xl text-[13px] font-semibold border cursor-pointer transition-colors ${
              unreadOnly
                ? "bg-[#2563eb] border-[#b4c5ff]/50 text-[#eeefff]"
                : "bg-[#191f2f] border-[#434655] text-[#dce2f8] hover:bg-[#232a3a]"
            }`}
          >
            {unreadOnly ? "Showing Unread Only" : "Unread Filter"}
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#434655]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-xl text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                isActive
                  ? "bg-[#2563eb] text-[#eeefff]"
                  : "bg-[#191f2f] hover:bg-[#2e3545] text-[#c3c6d7] hover:text-[#dce2f8]"
              }`}
            >
              <span>{tab === "All" ? "All Notifications" : tab}</span>
              <span
                className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                  isActive ? "bg-[#0c1322]/40 text-[#eeefff]" : "bg-[#2e3545] text-[#dce2f8]"
                }`}
              >
                {countForTab(tab)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Two-Column Feed + Details Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {visibleNotifications.length === 0 ? (
            <div className="bg-[#191f2f] border border-[#434655] rounded-xl p-8 text-center">
              <p className="text-[15px] font-semibold text-[#dce2f8]">No notifications in this view</p>
              <p className="text-[13px] text-[#c3c6d7] mt-1">
                All matching operational alerts have been reviewed or dismissed.
              </p>
            </div>
          ) : (
            visibleNotifications.map((item) => {
              const isSelected = item.id === selectedNotification?.id;
              const sevColor =
                item.severity === "High"
                  ? "text-[#ffb4ab]"
                  : item.severity === "Success"
                  ? "text-[#4cd7f6]"
                  : "text-[#7bd0ff]";

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedNotificationId(item.id);
                    markNotificationRead(item.id);
                  }}
                  className={`w-full text-left p-4 rounded-xl transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? "bg-[#232a3a] border border-[#b4c5ff]"
                      : item.read
                      ? "bg-[#151b2b] border border-[#434655]/70 opacity-85 hover:opacity-100"
                      : "bg-[#191f2f] border border-[#434655] hover:bg-[#232a3a]"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full mt-2 shrink-0 ${
                        !item.read ? "bg-[#2563eb]" : "bg-transparent"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] mb-1">
                        <span className={`font-semibold ${sevColor}`}>{item.severity}</span>
                        <span aria-hidden="true" className="text-[#8d90a0]">·</span>
                        <span className="text-[#4cd7f6]">{item.category}</span>
                        <span aria-hidden="true" className="text-[#8d90a0]">·</span>
                        <span className="text-[#c3c6d7]">{item.timestamp}</span>
                      </div>
                      <h3 className="text-[15px] font-semibold text-[#dce2f8] mb-1">
                        {item.title}
                      </h3>
                      <p className="text-[13px] text-[#c3c6d7] line-clamp-2">{item.summary}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#c3c6d7] shrink-0 mt-1" />
                </button>
              );
            })
          )}
        </div>

        {/* Right Details Inspector */}
        {selectedNotification && (
          <aside className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col justify-between h-fit sticky top-20 space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3.5 border-b border-[#434655]">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#b4c5ff]" />
                  <h3 className="text-[15px] font-semibold text-[#dce2f8]">
                    Notification Details
                  </h3>
                </div>
                <span
                  className={`text-[12px] font-semibold ${
                    selectedNotification.severity === "High"
                      ? "text-[#ffb4ab]"
                      : "text-[#4cd7f6]"
                  }`}
                >
                  {selectedNotification.severity} Priority
                </span>
              </div>

              <div>
                <h4 className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wide mb-1">
                  Event Title
                </h4>
                <p className="text-[14px] font-semibold text-[#dce2f8]">
                  {selectedNotification.title}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <h4 className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wide mb-1">
                    Source Telemetry
                  </h4>
                  <p className="text-[12px] font-mono text-[#4cd7f6]">
                    {selectedNotification.sourceTelemetry}
                  </p>
                </div>
                <div>
                  <h4 className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wide mb-1">
                    Affected Zone
                  </h4>
                  <p className="text-[12px] font-semibold text-[#dce2f8]">
                    {selectedNotification.affectedZone}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wide mb-1">
                  Detailed Description
                </h4>
                <p className="text-[13px] text-[#c3c6d7] leading-relaxed">
                  {selectedNotification.detailedDescription}
                </p>
              </div>

              <div className="p-3.5 bg-[#151b2b] rounded-xl border border-[#434655] space-y-1.5">
                <h4 className="text-[12px] text-[#4cd7f6] font-semibold">
                  AI Suggested Mitigation
                </h4>
                <p className="text-[13px] text-[#c3c6d7]">
                  {selectedNotification.suggestedMitigation}
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#434655]">
              <button
                type="button"
                onClick={() =>
                  deployZoneDiversion(
                    "zone-main-entrance",
                    `Mitigation deployed for ${selectedNotification.affectedZone}`
                  )
                }
                className="w-full py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Route className="w-4 h-4" />
                <span>Deploy Route Diversion</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage("incidents")}
                className="w-full py-2.5 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[13px] font-semibold border border-[#434655] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>View Incident Feed</span>
              </button>
              <button
                type="button"
                onClick={() => dismissNotification(selectedNotification.id)}
                className="w-full py-2 bg-transparent hover:bg-[#232a3a] text-[#c3c6d7] hover:text-[#dce2f8] rounded-xl text-[13px] font-medium cursor-pointer"
              >
                Dismiss Notification
              </button>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
}
