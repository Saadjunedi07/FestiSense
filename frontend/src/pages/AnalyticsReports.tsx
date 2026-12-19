import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Filter,
  Hourglass,
  MapPin,
  PieChart,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";

const HOURLY_BARS = [
  { hour: "12:00", pct: 30, visitors: 1450, tone: "primary" },
  { hour: "13:00", pct: 45, visitors: 2180, tone: "primary" },
  { hour: "14:00", pct: 60, visitors: 2950, tone: "secondary" },
  { hour: "15:00", pct: 75, visitors: 3720, tone: "secondary" },
  { hour: "16:00", pct: 85, visitors: 4210, tone: "secondary" },
  { hour: "17:00", pct: 95, visitors: 4920, tone: "secondary" },
  { hour: "18:00", pct: 100, visitors: 5400, tone: "error" },
  { hour: "19:00", pct: 80, visitors: 4120, tone: "secondary" },
  { hour: "20:00", pct: 60, visitors: 3010, tone: "primary" },
  { hour: "21:00", pct: 40, visitors: 1980, tone: "primary" },
];

export function AnalyticsReports() {
  const {
    zones,
    incidents,
    settings,
    getZoneStatus,
    setActivePage,
    setSelectedZoneId,
    pushToast,
    triggerManualSync,
    dashboardAnalytics,
    crowdAnalytics,
    incidentAnalytics,
  } = useFestiSense();

  const [selectedDate, setSelectedDate] = useState("Today: Dec 24, 2024");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const filteredZones = useMemo(() => {
    if (zoneFilter === "all") return zones;
    return zones.filter((z) => z.id === zoneFilter);
  }, [zones, zoneFilter]);

  const rankedZones = useMemo(
    () => [...filteredZones].sort((a, b) => b.totalFootfall - a.totalFootfall),
    [filteredZones]
  );

  const totalFootfall = useMemo(() => {
    if (zoneFilter === "all" && dashboardAnalytics) return dashboardAnalytics.totalFootfall;
    return filteredZones.reduce((sum, z) => sum + z.totalFootfall, 0);
  }, [dashboardAnalytics, filteredZones, zoneFilter]);

  const avgOccupancyPct = useMemo(() => {
    if (zoneFilter === "all" && crowdAnalytics) return crowdAnalytics.averageDensityPct;
    if (zoneFilter === "all" && dashboardAnalytics) return dashboardAnalytics.overallDensityPct;
    if (filteredZones.length === 0) return 0;
    const avg =
      filteredZones.reduce((sum, z) => sum + (z.occupancy / z.capacity) * 100, 0) /
      filteredZones.length;
    return Number(avg.toFixed(1));
  }, [crowdAnalytics, dashboardAnalytics, filteredZones, zoneFilter]);

  const densityBreakdown = useMemo(() => {
    const counts = { Optimal: 0, Moderate: 0, Warning: 0, Overload: 0 };
    if (zoneFilter === "all" && crowdAnalytics) {
      counts.Optimal = crowdAnalytics.densityDistribution.Optimal ?? 0;
      counts.Moderate = crowdAnalytics.densityDistribution.Moderate ?? 0;
      counts.Warning = crowdAnalytics.densityDistribution.Warning ?? 0;
      counts.Overload = crowdAnalytics.densityDistribution.Overload ?? 0;
    } else {
      filteredZones.forEach((zone) => {
        const status = getZoneStatus(zone);
        counts[status] = (counts[status] ?? 0) + 1;
      });
    }
    const total = Math.max(1, counts.Optimal + counts.Moderate + counts.Warning + counts.Overload);
    const optPct = Math.round((counts.Optimal / total) * 100);
    const modPct = Math.round((counts.Moderate / total) * 100);
    const warnPct = Math.round((counts.Warning / total) * 100);
    const overPct = Math.max(0, 100 - optPct - modPct - warnPct);
    const s1 = optPct;
    const s2 = optPct + modPct;
    const s3 = s2 + warnPct;
    return {
      optPct,
      modPct,
      warnPct,
      overPct,
      gradient: `conic-gradient(#4cd7f6 0% ${s1}%, #2563eb ${s1}% ${s2}%, #f59e0b ${s2}% ${s3}%, #ffb4ab ${s3}% 100%)`,
    };
  }, [crowdAnalytics, filteredZones, getZoneStatus, zoneFilter]);

  const totalIncidentCount = incidentAnalytics?.totalIncidents ?? incidents.length;
  const activeCriticalCount =
    incidentAnalytics?.activeByPriority.Critical ??
    incidents.filter((i) => i.priority === "Critical" && i.status !== "Resolved").length;

  const incidentCategories = useMemo(() => {
    const counts: Record<string, number> = {
      "Crowd congestion": 0,
      "Blocked pathway": 0,
      "Medical assistance request": 0,
      "Temporary facility closure": 0,
    };
    incidents.forEach((i) => {
      counts[i.type] = (counts[i.type] ?? 0) + 1;
    });
    const total = Math.max(1, incidents.length);
    return Object.entries(counts).map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [incidents]);

  const downloadCsv = () => {
    const header = "Zone,Code,Occupancy,Capacity,UtilizationPct,TotalFootfall,DwellMinutes\n";
    const rows = rankedZones
      .map((z) => {
        const pct = Math.round((z.occupancy / z.capacity) * 100);
        return `"${z.name}",${z.code},${z.occupancy},${z.capacity},${pct}%,${z.totalFootfall},${z.dwellTimeMins}`;
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "festisense-telemetry-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "CSV Telemetry Downloaded",
      detail: "Exported zone utilization and footfall data.",
      tone: "success",
    });
  };

  const exportSummaryReport = () => {
    const summaryText = [
      `FestiSense Event Intelligence Summary - ${settings.eventName}`,
      `Date: ${selectedDate}`,
      `Total Attendance: ${totalFootfall.toLocaleString()}`,
      `Average Zone Occupancy: ${avgOccupancyPct}%`,
      `Logged Incidents: ${incidents.length}`,
      "",
      "Zone Breakdown:",
      ...rankedZones.map(
        (z) =>
          `- ${z.name}: ${z.occupancy}/${z.capacity} (${Math.round(
            (z.occupancy / z.capacity) * 100
          )}%), Footfall ${z.totalFootfall.toLocaleString()}`
      ),
    ].join("\n");

    const blob = new Blob([summaryText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "festisense-executive-summary.txt";
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "Executive Report Exported",
      detail: "Summary report generated for command archive.",
      tone: "success",
    });
  };

  return (
    <main className="flex-1 p-5 lg:p-8 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] lg:text-[32px] font-semibold text-[#dce2f8] tracking-tight">
            Analytics & Intelligence Reports
          </h1>
          <p className="text-[14px] text-[#c3c6d7] mt-1">
            Comprehensive post-event telemetry, visitor flow analytics, and operational metrics
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              pushToast({
                title: "Daily Digest Scheduled",
                detail: "Automated summary configured for 23:15 EST delivery.",
                tone: "info",
              })
            }
            className="px-4 py-2 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[13px] font-medium flex items-center gap-2 border border-[#434655] cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-4 h-4" />
            <span>Schedule Digest</span>
          </button>
          <button
            type="button"
            onClick={exportSummaryReport}
            className="px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] rounded-xl text-[13px] font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#151b2b] px-3 py-2 rounded-lg border border-[#434655] text-[13px]">
            <Calendar className="w-4 h-4 text-[#4cd7f6]" />
            <select
              aria-label="Select report date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-[#dce2f8] focus:outline-none cursor-pointer"
            >
              <option className="bg-[#191f2f]">Today: Dec 24, 2024</option>
              <option className="bg-[#191f2f]">Dec 23, 2024</option>
              <option className="bg-[#191f2f]">Full Festival Week</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-[#151b2b] px-3 py-2 rounded-lg border border-[#434655] text-[13px]">
            <MapPin className="w-4 h-4 text-[#4cd7f6]" />
            <select
              aria-label="Filter analytics by zone"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="bg-transparent text-[#dce2f8] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#191f2f]">All Zones</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id} className="bg-[#191f2f]">
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-[#151b2b] px-3 py-2 rounded-lg border border-[#434655] text-[13px]">
            <Filter className="w-4 h-4 text-[#4cd7f6]" />
            <select
              aria-label="Filter analytics by incident category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-transparent text-[#dce2f8] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#191f2f]">All Categories</option>
              <option value="Crowd congestion" className="bg-[#191f2f]">Crowd Congestion</option>
              <option value="Blocked pathway" className="bg-[#191f2f]">Blocked Pathways</option>
              <option value="Medical assistance request" className="bg-[#191f2f]">Medical Requests</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={triggerManualSync}
          className="px-4 py-2 bg-[#232a3a] hover:bg-[#2e3545] text-[#4cd7f6] rounded-lg text-[13px] font-medium flex items-center gap-2 border border-[#434655] cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {/* 5 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[11px] font-medium">Total Visitor Attendance</span>
              <Users className="w-4 h-4 text-[#4cd7f6]" />
            </div>
            <div className="text-[24px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              {totalFootfall.toLocaleString()}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1 text-[12px] text-[#4cd7f6]">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>+12.4% vs yesterday</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[11px] font-medium">Peak Crowd Hours</span>
              <Zap className="w-4 h-4 text-[#4cd7f6]" />
            </div>
            <div className="text-[22px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              17:30 – 19:00
            </div>
          </div>
          <div className="mt-3 text-[12px] text-[#c3c6d7] tabular-nums">
            Peak: 5,400 visitors / 15m
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[11px] font-medium">Average Zone Occupancy</span>
              <PieChart className="w-4 h-4 text-[#7bd0ff]" />
            </div>
            <div className="text-[24px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              {avgOccupancyPct}%
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1 text-[12px] text-[#7bd0ff]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Target threshold &lt;80%</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[11px] font-medium">Average Waiting Time</span>
              <Hourglass className="w-4 h-4 text-[#4cd7f6]" />
            </div>
            <div className="text-[24px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              8.4 mins
            </div>
          </div>
          <div className="mt-3 flex items-center gap-1 text-[12px] text-[#4cd7f6]">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>-2.1m vs benchmark</span>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[11px] font-medium">Incident Frequency</span>
              <AlertTriangle className="w-4 h-4 text-[#ffb4ab]" />
            </div>
            <div className="text-[24px] font-semibold text-[#dce2f8] mt-1.5 tabular-nums">
              {totalIncidentCount} Total
            </div>
          </div>
          <div className="mt-3 text-[12px] text-[#ffb4ab] tabular-nums">
            {activeCriticalCount} active critical
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[17px] font-semibold text-[#dce2f8]">Hourly Visitor Attendance</h3>
              <p className="text-[13px] text-[#c3c6d7]">
                Actual footfall vs forecasted inflow trajectory
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px]">
              <span className="flex items-center gap-1.5 text-[#4cd7f6]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4cd7f6]" /> Actual
              </span>
              <span className="flex items-center gap-1.5 text-[#b4c5ff]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" /> Forecast
              </span>
            </div>
          </div>

          <div className="h-60 w-full flex items-end gap-2.5 pt-6 border-b border-[#434655] pb-2">
            {HOURLY_BARS.map((bar) => {
              const bg =
                bar.tone === "error"
                  ? "bg-[#ffb4ab]"
                  : bar.tone === "secondary"
                  ? "bg-[#4cd7f6]"
                  : "bg-[#2563eb]/75";
              return (
                <div key={bar.hour} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <div
                    title={`${bar.hour}: ${bar.visitors.toLocaleString()} visitors`}
                    className={`w-full rounded-t transition-opacity hover:opacity-100 opacity-85 ${bg}`}
                    style={{ height: `${bar.pct}%` }}
                  />
                  <span className="text-[11px] text-[#c3c6d7] tabular-nums">{bar.hour}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Crowd Density Distribution Donut */}
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div>
            <h3 className="text-[17px] font-semibold text-[#dce2f8]">Crowd Density Distribution</h3>
            <p className="text-[13px] text-[#c3c6d7]">Zone pressure breakdown</p>
          </div>
          <div className="my-5 flex items-center justify-center">
            <div
              className="w-40 h-40 rounded-full relative flex items-center justify-center"
              style={{
                background: densityBreakdown.gradient,
              }}
            >
              <div className="w-26 h-26 bg-[#191f2f] rounded-full flex flex-col items-center justify-center">
                <span className="text-[18px] font-bold text-[#dce2f8] tabular-nums">
                  {avgOccupancyPct}%
                </span>
                <span className="text-[11px] text-[#c3c6d7]">Avg Density</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[12px] text-[#dce2f8] tabular-nums">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-[#4cd7f6]" /> Optimal ({densityBreakdown.optPct}%)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-[#2563eb]" /> Moderate ({densityBreakdown.modPct}%)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-amber-500" /> High ({densityBreakdown.warnPct}%)
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-[#ffb4ab]" /> Critical ({densityBreakdown.overPct}%)
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col gap-4">
          <div>
            <h3 className="text-[17px] font-semibold text-[#dce2f8]">
              Zone-Wise Occupancy Comparison
            </h3>
            <p className="text-[13px] text-[#c3c6d7]">
              Current capacity percentage across primary festival zones
            </p>
          </div>
          <div className="flex flex-col gap-3.5">
            {filteredZones.map((zone) => {
              const pct = Math.round((zone.occupancy / zone.capacity) * 100);
              const status = getZoneStatus(zone);
              const barColor =
                status === "Overload"
                  ? "bg-[#ffb4ab]"
                  : status === "Warning"
                  ? "bg-[#4cd7f6]"
                  : status === "Moderate"
                  ? "bg-[#b4c5ff]"
                  : "bg-[#7bd0ff]";
              return (
                <div key={zone.id}>
                  <div className="flex justify-between text-[13px] mb-1">
                    <span className="text-[#dce2f8]">{zone.name}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        pct >= 100 ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
                      }`}
                    >
                      {pct}%{pct >= 100 ? " (Over Capacity)" : ""}
                    </span>
                  </div>
                  <div className="w-full bg-[#232a3a] h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`${barColor} h-full rounded-full`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col gap-4">
          <div>
            <h3 className="text-[17px] font-semibold text-[#dce2f8]">
              Incident Category Breakdown
            </h3>
            <p className="text-[13px] text-[#c3c6d7]">Distribution of logged operational anomalies</p>
          </div>
          <div className="flex flex-col gap-3.5">
            {incidentCategories
              .filter((c) => categoryFilter === "all" || c.label === categoryFilter)
              .map((cat) => (
                <div key={cat.label}>
                  <div className="flex justify-between text-[13px] mb-1">
                    <span className="text-[#dce2f8]">{cat.label}</span>
                    <span className="text-[#dce2f8] font-semibold tabular-nums">
                      {cat.count} incidents ({cat.pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-[#232a3a] h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-[#2563eb] h-full rounded-full"
                      style={{ width: `${Math.max(4, cat.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Zone Popularity Ranking Table */}
      <div className="bg-[#191f2f] rounded-xl border border-[#434655] overflow-hidden">
        <div className="p-5 border-b border-[#434655] flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-semibold text-[#dce2f8]">Zone Popularity Ranking</h3>
            <p className="text-[13px] text-[#c3c6d7]">
              Ranked by total visitor footfall, peak capacity, and safety status
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage("map")}
            className="text-[12px] text-[#4cd7f6] font-medium hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View Live Map</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#151b2b] text-[12px] text-[#c3c6d7] border-b border-[#434655]">
                <th className="py-3 px-5 font-medium">Rank & Zone Name</th>
                <th className="py-3 px-5 font-medium text-right">Total Footfall</th>
                <th className="py-3 px-5 font-medium text-right">Current Capacity</th>
                <th className="py-3 px-5 font-medium text-right">Avg Dwell Time</th>
                <th className="py-3 px-5 font-medium">Safety Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#434655]/70 text-[13px]">
              {rankedZones.map((zone, idx) => {
                const pct = Math.round((zone.occupancy / zone.capacity) * 100);
                const status = getZoneStatus(zone);
                return (
                  <tr
                    key={zone.id}
                    onClick={() => {
                      setSelectedZoneId(zone.id);
                      setActivePage("map");
                    }}
                    className="hover:bg-[#232a3a] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 flex items-center gap-3">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-semibold text-[11px] tabular-nums ${
                          idx === 0
                            ? "bg-[#2563eb] text-[#eeefff]"
                            : "bg-[#232a3a] text-[#dce2f8]"
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-medium text-[#dce2f8]">{zone.name}</span>
                    </td>
                    <td className="py-3 px-5 text-right text-[#c3c6d7] tabular-nums">
                      {zone.totalFootfall.toLocaleString()}
                    </td>
                    <td
                      className={`py-3 px-5 text-right font-semibold tabular-nums ${
                        pct >= 100 ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
                      }`}
                    >
                      {pct}%
                    </td>
                    <td className="py-3 px-5 text-right text-[#c3c6d7] tabular-nums">
                      {zone.dwellTimeMins} mins
                    </td>
                    <td className="py-3 px-5">
                      <span
                        className={`text-[12px] font-medium ${
                          status === "Overload"
                            ? "text-[#ffb4ab]"
                            : status === "Warning"
                            ? "text-amber-300"
                            : "text-[#4cd7f6]"
                        }`}
                      >
                        {status === "Overload" ? "Congested" : status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Event Summary & Export Panel */}
      <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655] flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            <Bot className="w-5 h-5 text-[#4cd7f6]" />
            <h3 className="text-[16px] font-semibold text-[#dce2f8]">Generate Event Summary</h3>
          </div>
          <p className="text-[13px] text-[#c3c6d7] leading-relaxed">
            Simulated telemetry summary: peak utilization observed at{" "}
            {crowdAnalytics?.busiestZoneName ?? "Gingerbread Food Court"}, with{" "}
            {totalFootfall.toLocaleString()} total footfall and {totalIncidentCount} tracked
            incidents across {zones.length} festival sectors.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={downloadCsv}
            className="px-4 py-2.5 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[13px] font-medium border border-[#434655] flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Download CSV Telemetry</span>
          </button>
          <button
            type="button"
            onClick={exportSummaryReport}
            className="px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] rounded-xl text-[13px] font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Summary Report</span>
          </button>
        </div>
      </div>
    </main>
  );
}
