import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  Info,
  TrendingUp,
  Zap,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { ASSETS } from "../data/initialState";

export function OverviewDashboard() {
  const {
    zones,
    incidents,
    settings,
    getZoneStatus,
    setSelectedZoneId,
    setSelectedIncidentId,
    setActivePage,
    toggleZoneDiversion,
    dashboardAnalytics,
    occupancyHistoryByZone,
    fetchZoneOccupancyHistory,
  } = useFestiSense();

  const [selectedFilterZone, setSelectedFilterZone] = useState<string>("all");
  const [mapLayer, setMapLayer] = useState<"heatmap" | "flow">("heatmap");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const visibleZones = useMemo(() => {
    if (selectedFilterZone === "all") return zones;
    return zones.filter((z) => z.id === selectedFilterZone);
  }, [zones, selectedFilterZone]);

  const trendTargetZone = useMemo(
    () =>
      selectedFilterZone === "all"
        ? zones.find((z) => z.id === "zone-main-entrance") ?? zones[0]
        : visibleZones[0] ?? zones[0],
    [selectedFilterZone, visibleZones, zones]
  );

  useEffect(() => {
    if (!trendTargetZone?.id) return;
    const controller = new AbortController();
    void fetchZoneOccupancyHistory(trendTargetZone.id, controller.signal);
    return () => controller.abort();
  }, [fetchZoneOccupancyHistory, trendTargetZone?.id]);

  const totalVisitors = useMemo(() => {
    if (selectedFilterZone === "all" && dashboardAnalytics) {
      return dashboardAnalytics.totalOccupancy;
    }
    return visibleZones.reduce((acc, z) => acc + z.occupancy, 0);
  }, [dashboardAnalytics, selectedFilterZone, visibleZones]);

  const highDensityZonesCount = useMemo(
    () =>
      visibleZones.filter((z) => {
        const st = getZoneStatus(z);
        return st === "Overload" || st === "Warning";
      }).length,
    [visibleZones, getZoneStatus]
  );

  const activeIncidentsList = useMemo(
    () => incidents.filter((inc) => inc.status !== "Resolved"),
    [incidents]
  );

  const activeIncidentsCount =
    selectedFilterZone === "all" && dashboardAnalytics
      ? dashboardAnalytics.activeIncidents
      : activeIncidentsList.length;

  const targetActionZone = useMemo(
    () => zones.find((z) => z.id === "zone-main-entrance") ?? zones[0],
    [zones]
  );

  const densityTrendBars = useMemo(() => {
    const history = trendTargetZone ? occupancyHistoryByZone[trendTargetZone.id] ?? [] : [];
    const currentPct = trendTargetZone
      ? Math.round((trendTargetZone.occupancy / Math.max(1, trendTargetZone.capacity)) * 100)
      : 0;
    const pred15 = trendTargetZone?.predicted15mPct ?? currentPct;
    const pred30 = trendTargetZone?.predicted30mPct ?? currentPct;
    const toTone = (pct: number): "primary" | "secondary" | "error" =>
      pct >= 90 ? "error" : pct >= 70 ? "secondary" : "primary";

    if (history.length > 0) {
      const histBars = history.slice(-5).map((sample, idx, arr) => {
        const minsAgo = (arr.length - 1 - idx) * 15;
        const pct = Math.min(100, Math.round(sample.densityPct));
        return {
          label: minsAgo === 0 ? "Now" : `-${minsAgo}m`,
          pct,
          tone: toTone(pct),
        };
      });
      return [
        ...histBars,
        { label: "+15m", pct: Math.min(100, pred15), tone: toTone(pred15) },
        { label: "+30m", pct: Math.min(100, pred30), tone: toTone(pred30) },
      ];
    }

    return [
      { label: "-45m", pct: Math.max(20, Math.round(currentPct * 0.82)), tone: toTone(currentPct * 0.82) },
      { label: "-30m", pct: Math.max(25, Math.round(currentPct * 0.88)), tone: toTone(currentPct * 0.88) },
      { label: "-15m", pct: Math.max(30, Math.round(currentPct * 0.94)), tone: toTone(currentPct * 0.94) },
      { label: "Now", pct: Math.min(100, currentPct), tone: toTone(currentPct) },
      { label: "+15m", pct: Math.min(100, pred15), tone: toTone(pred15) },
      { label: "+30m", pct: Math.min(100, pred30), tone: toTone(pred30) },
    ];
  }, [occupancyHistoryByZone, trendTargetZone]);

  return (
    <main className="flex-1 p-5 lg:p-8 flex flex-col gap-7 max-w-[1600px] w-full mx-auto">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-[12px] text-[#c3c6d7] mb-1.5">
            <span className="font-semibold text-[#4cd7f6]">Live Event</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{settings.eventDate} · 18:30 EST</span>
          </div>
          <h1 className="text-[28px] lg:text-[32px] font-semibold text-[#dce2f8] tracking-tight">
            Festival Overview
          </h1>
          <p className="text-[14px] text-[#c3c6d7] mt-1">
            Real-time intelligence for {settings.eventName}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex items-center bg-[#191f2f] border border-[#434655] rounded-xl px-3.5 py-2">
            <Calendar className="w-4 h-4 text-[#4cd7f6] mr-2 shrink-0" />
            <select
              aria-label="Filter dashboard by festival zone"
              value={selectedFilterZone}
              onChange={(e) => setSelectedFilterZone(e.target.value)}
              className="bg-transparent text-[13px] font-medium text-[#dce2f8] focus:outline-none cursor-pointer pr-4"
            >
              <option value="all" className="bg-[#191f2f]">
                Zone: All North Pole Sectors
              </option>
              {zones.map((z) => (
                <option key={z.id} value={z.id} className="bg-[#191f2f]">
                  Zone: {z.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#c3c6d7] tracking-wide">
              Total Visitors
            </p>
            <h3 className="text-[32px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              {totalVisitors.toLocaleString()}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[#4cd7f6] text-[12px] font-medium">
            <TrendingUp className="w-4 h-4" />
            <span className="tabular-nums">+12% vs last hour</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#c3c6d7] tracking-wide">
              Active Zones
            </p>
            <h3 className="text-[32px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              {visibleZones.length}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[#4cd7f6] text-[12px] font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>All zones operational</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-5 rounded-xl border border-[#ffb4ab]/40 flex flex-col justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#c3c6d7] tracking-wide">
              High-Density Zones
            </p>
            <h3 className="text-[32px] font-semibold text-[#ffb4ab] mt-1.5 tabular-nums">
              {highDensityZonesCount}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 mt-4 text-[#ffb4ab] text-[12px] font-medium">
            <AlertTriangle className="w-4 h-4" />
            <span>{highDensityZonesCount > 0 ? "Action required" : "Within safe limits"}</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#c3c6d7] tracking-wide">
              Active Incidents
            </p>
            <h3 className="text-[32px] font-semibold text-[#7bd0ff] mt-1.5 tabular-nums">
              {activeIncidentsCount}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setActivePage("incidents")}
            className="flex items-center gap-1.5 mt-4 text-[#7bd0ff] hover:underline text-[12px] font-medium text-left cursor-pointer"
          >
            <Info className="w-4 h-4" />
            <span>Under dispatch review</span>
          </button>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Crowd Distribution Map */}
        <div className="lg:col-span-2 bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
            <div>
              <h3 className="text-[19px] font-semibold text-[#dce2f8]">
                Live Crowd Distribution
              </h3>
              <p className="text-[13px] text-[#c3c6d7]">
                Real-time heatmap telemetry across North Pole sectors
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#151b2b] rounded-lg border border-[#434655]">
              <button
                type="button"
                onClick={() => setMapLayer("heatmap")}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mapLayer === "heatmap"
                    ? "bg-[#2563eb] text-[#eeefff]"
                    : "text-[#c3c6d7] hover:text-[#dce2f8]"
                }`}
              >
                Heatmap
              </button>
              <button
                type="button"
                onClick={() => setMapLayer("flow")}
                className={`px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  mapLayer === "flow"
                    ? "bg-[#2563eb] text-[#eeefff]"
                    : "text-[#c3c6d7] hover:text-[#dce2f8]"
                }`}
              >
                Flow Vector
              </button>
            </div>
          </div>

          <div className="w-full h-80 rounded-xl overflow-hidden relative border border-[#434655] bg-[#070e1d]">
            <img
              src={ASSETS.heatmapOverview}
              alt="Overhead thermal crowd distribution across the Winter Wonderland Festival grounds"
              className="w-full h-full object-cover opacity-85"
              referrerPolicy="no-referrer"
            />
            {mapLayer === "flow" && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 800 320"
                preserveAspectRatio="none"
              >
                <defs>
                  <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L7,3 z" fill="#4cd7f6" />
                  </marker>
                </defs>
                <path
                  d="M 110 160 Q 250 110 420 155"
                  fill="none"
                  stroke="#4cd7f6"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  markerEnd="url(#arrow)"
                />
                <path
                  d="M 430 155 Q 560 95 660 150"
                  fill="none"
                  stroke="#ffb4ab"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  markerEnd="url(#arrow)"
                />
                <path
                  d="M 220 240 Q 380 260 580 225"
                  fill="none"
                  stroke="#7bd0ff"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  markerEnd="url(#arrow)"
                />
              </svg>
            )}

            {/* Interactive Zone Hotspot Pins */}
            {visibleZones.map((zone) => {
              const pct = Math.round((zone.occupancy / zone.capacity) * 100);
              const status = getZoneStatus(zone);
              const colorClass =
                status === "Overload"
                  ? "border-[#ffb4ab] bg-[#93000a]/85 text-[#ffdad6]"
                  : status === "Warning"
                  ? "border-amber-400 bg-[#191f2f]/90 text-amber-300"
                  : "border-[#4cd7f6]/60 bg-[#151b2b]/90 text-[#dce2f8]";

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    setSelectedZoneId(zone.id);
                    setActivePage("map");
                  }}
                  style={{ left: `${zone.mapPosition.xPct}%`, top: `${zone.mapPosition.yPct}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg border backdrop-blur-md text-[11px] font-medium shadow-md hover:scale-105 transition-transform cursor-pointer whitespace-nowrap ${colorClass}`}
                >
                  {zone.shortName} · <span className="tabular-nums font-semibold">{pct}%</span>
                </button>
              );
            })}

            <div className="absolute bottom-3 left-3 bg-[#0c1322]/90 backdrop-blur-md px-3.5 py-2 rounded-lg border border-[#434655] flex items-center gap-4 text-[11px] text-[#dce2f8]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4cd7f6]" />
                Optimal
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#b4c5ff]" />
                Moderate
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ffb4ab]" />
                Congested
              </span>
            </div>
          </div>
        </div>

        {/* Zone Occupancy Progress List */}
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="mb-4">
            <h3 className="text-[19px] font-semibold text-[#dce2f8]">Zone Occupancy</h3>
            <p className="text-[13px] text-[#c3c6d7]">Capacity utilization per zone</p>
          </div>
          <div className="flex flex-col gap-4">
            {zones.map((zone) => {
              const pct = Math.round((zone.occupancy / zone.capacity) * 100);
              const status = getZoneStatus(zone);
              const barColor =
                status === "Overload"
                  ? "bg-[#ffb4ab]"
                  : status === "Warning"
                  ? "bg-amber-400"
                  : status === "Moderate"
                  ? "bg-[#7bd0ff]"
                  : "bg-[#4cd7f6]";
              const textColor =
                status === "Overload"
                  ? "text-[#ffb4ab]"
                  : status === "Warning"
                  ? "text-amber-300"
                  : "text-[#4cd7f6]";

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    setSelectedZoneId(zone.id);
                    setActivePage("map");
                  }}
                  className="text-left group cursor-pointer"
                >
                  <div className="flex justify-between text-[13px] mb-1.5">
                    <span className="text-[#dce2f8] font-medium group-hover:text-[#4cd7f6] transition-colors">
                      {zone.name}
                    </span>
                    <span className={`font-semibold tabular-nums ${textColor}`}>{pct}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#2e3545] rounded-full overflow-hidden">
                    <div
                      className={`${barColor} h-full rounded-full transition-all duration-300`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Secondary Row Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Crowd Density Trend Chart */}
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex justify-between items-start gap-2 mb-5">
            <div>
              <h3 className="text-[18px] font-semibold text-[#dce2f8]">Density Trend (30m)</h3>
              <p className="text-[13px] text-[#c3c6d7]">Predicted influx vs actual telemetry</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("prediction")}
              className="text-[12px] font-medium text-[#4cd7f6] hover:underline cursor-pointer whitespace-nowrap"
            >
              AI Forecast →
            </button>
          </div>

          <div className="h-44 flex items-end gap-2.5 pt-6 px-1 border-b border-[#434655] relative">
            {densityTrendBars.map((bar, idx) => {
              const color =
                bar.tone === "error"
                  ? "bg-[#ffb4ab]"
                  : bar.tone === "secondary"
                  ? "bg-[#4cd7f6]"
                  : "bg-[#2563eb]";
              return (
                <div
                  key={bar.label}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative cursor-pointer"
                >
                  {hoveredBarIdx === idx && (
                    <span className="absolute -top-1 text-[11px] font-mono tabular-nums text-[#dce2f8] bg-[#232a3a] border border-[#434655] px-1.5 py-0.5 rounded">
                      {bar.pct}%
                    </span>
                  )}
                  <div
                    className={`w-full rounded-t transition-opacity ${color} ${
                      hoveredBarIdx === idx ? "opacity-100" : "opacity-80"
                    }`}
                    style={{ height: `${bar.pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] text-[#c3c6d7] mt-2.5 tabular-nums">
            <span>{densityTrendBars[0]?.label ?? "-60m"}</span>
            <span>Now</span>
            <span>+15m</span>
            <span>+30m</span>
          </div>
        </div>

        {/* Recent Incidents */}
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-[18px] font-semibold text-[#dce2f8]">Recent Incidents</h3>
              <p className="text-[13px] text-[#c3c6d7]">Active dispatch & alerts log</p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage("incidents")}
              className="text-[12px] font-medium text-[#7bd0ff] hover:underline cursor-pointer tabular-nums"
            >
              {activeIncidentsList.length} Active
            </button>
          </div>
          <div className="flex flex-col gap-3">
            {incidents.slice(0, 3).map((inc) => {
              const Icon =
                inc.priority === "Critical"
                  ? AlertTriangle
                  : inc.status === "Resolved"
                  ? CheckCircle2
                  : Info;
              const iconColor =
                inc.priority === "Critical"
                  ? "text-[#ffb4ab]"
                  : inc.status === "Resolved"
                  ? "text-[#4cd7f6]"
                  : "text-[#7bd0ff]";

              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => {
                    setSelectedIncidentId(inc.id);
                    setActivePage("incidents");
                  }}
                  className="w-full text-left flex items-start gap-3 p-3 bg-[#151b2b] hover:bg-[#232a3a] rounded-xl border border-[#434655] transition-colors cursor-pointer"
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[#dce2f8] truncate">
                      {inc.type} · {inc.zone}
                    </p>
                    <p className="text-[12px] text-[#c3c6d7] truncate mt-0.5">
                      {inc.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* AI Recommendations Panel */}
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-[#4cd7f6]" />
                <h3 className="text-[18px] font-semibold text-[#dce2f8]">AI Festival Agent</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage("agent")}
                className="text-[12px] text-[#4cd7f6] hover:underline cursor-pointer"
              >
                Open Console
              </button>
            </div>
            <p className="text-[13px] text-[#c3c6d7] mb-4">
              Automated operational insights and mitigation strategies.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <div className="p-3 bg-[#151b2b] rounded-xl border border-[#434655]">
              <p className="text-[12px] font-semibold text-[#ffb4ab]">
                Main Entrance Approaching Capacity
              </p>
              <p className="text-[12px] text-[#c3c6d7] mt-0.5">
                Ingress flow rate is 15% higher than baseline hourly forecast.
              </p>
            </div>

            <div className="p-3 bg-[#2563eb]/15 rounded-xl border border-[#2563eb]/40">
              <p className="text-[12px] font-semibold text-[#b4c5ff]">Recommended Action</p>
              <p className="text-[13px] text-[#dce2f8] mt-1 mb-3">
                {targetActionZone?.diversionActive
                  ? `Gate B diversion active for ${targetActionZone.shortName}. Flow stabilizing.`
                  : "Open alternative entrance Gate B immediately to balance turnstile queues."}
              </p>
              <button
                type="button"
                onClick={() =>
                  void toggleZoneDiversion(
                    targetActionZone.id,
                    targetActionZone.diversionActive
                      ? `Gate B diversion deactivated for ${targetActionZone.shortName}.`
                      : "Gate B diversion deployed from Festival Overview."
                  )
                }
                className="w-full py-2 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] font-medium rounded-lg text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>
                  {targetActionZone?.diversionActive
                    ? "Deactivate Diversion"
                    : "Deploy Action Plan"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
