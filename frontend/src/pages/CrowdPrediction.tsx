import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";

type Horizon = "15m" | "30m";

export function CrowdPrediction() {
  const {
    zones,
    getZoneStatus,
    toggleZoneDiversion,
    predictionsByZone,
    occupancyHistoryByZone,
    fetchZoneOccupancyHistory,
    fetchZonePrediction,
    refreshOrganizerData,
    pushToast,
  } = useFestiSense();
  const [horizon, setHorizon] = useState<Horizon>("30m");
  const [zoneFilter, setZoneFilter] = useState<string>("all");
  const [recalibrating, setRecalibrating] = useState(false);

  const horizonMinutes: 15 | 30 = horizon === "15m" ? 15 : 30;

  const filteredZones = useMemo(() => {
    if (zoneFilter === "all") return zones;
    return zones.filter((z) => z.id === zoneFilter);
  }, [zones, zoneFilter]);

  const getPredictedPct = (zoneId: string, fallbackPct: number) => {
    const summary = predictionsByZone[zoneId];
    if (!summary) return fallbackPct;
    return Math.round(
      horizon === "15m"
        ? summary.prediction15m.predictedDensityPct
        : summary.prediction30m.predictedDensityPct
    );
  };

  const criticalRiskZones = useMemo(
    () =>
      zones.filter(
        (z) =>
          getPredictedPct(
            z.id,
            horizon === "15m" ? z.predicted15mPct : z.predicted30mPct
          ) >= 90
      ),
    [zones, predictionsByZone, horizon]
  );

  const activeDiversionsCount = useMemo(
    () => zones.filter((z) => z.diversionActive).length,
    [zones]
  );

  const mainEntrance = zones.find((z) => z.id === "zone-main-entrance") ?? zones[0];
  const chartZone = zoneFilter === "all" ? mainEntrance : filteredZones[0] ?? mainEntrance;

  useEffect(() => {
    if (!chartZone?.id) return;
    const controller = new AbortController();
    void Promise.all([
      fetchZoneOccupancyHistory(chartZone.id, controller.signal),
      fetchZonePrediction(chartZone.id, horizonMinutes, controller.signal),
    ]);
    return () => controller.abort();
  }, [chartZone?.id, fetchZoneOccupancyHistory, fetchZonePrediction, horizonMinutes]);

  const mainCurrentPct = Math.round((mainEntrance.occupancy / Math.max(1, mainEntrance.capacity)) * 100);
  const mainPredictedPct = getPredictedPct(
    mainEntrance.id,
    horizon === "15m" ? mainEntrance.predicted15mPct : mainEntrance.predicted30mPct
  );

  const chartSummary = chartZone ? predictionsByZone[chartZone.id] : undefined;
  const chartPred =
    horizon === "15m" ? chartSummary?.prediction15m : chartSummary?.prediction30m;
  const confidencePct = Math.round((chartPred?.confidence ?? 0.82) * 100);
  const trendPerMin = chartPred?.trendPerMinute ?? 0;

  const handleRecalibrate = async () => {
    setRecalibrating(true);
    try {
      await refreshOrganizerData();
      if (chartZone?.id) {
        await Promise.all([
          fetchZoneOccupancyHistory(chartZone.id),
          fetchZonePrediction(chartZone.id, horizonMinutes),
        ]);
      }
      pushToast({
        title: "Forecast Model Synchronized",
        detail: `Deterministic ${horizon} predictions refreshed for ${zones.length} zones.`,
        tone: "success",
      });
    } finally {
      setRecalibrating(false);
    }
  };

  const chartGeometry = useMemo(() => {
    const history = chartZone ? occupancyHistoryByZone[chartZone.id] ?? [] : [];
    const densityToY = (pct: number) => Math.max(18, Math.min(178, 178 - Math.min(130, pct) * 1.2));
    const currentDensity = chartZone
      ? (chartZone.occupancy / Math.max(1, chartZone.capacity)) * 100
      : 50;
    const histPoints =
      history.length >= 2
        ? history.slice(-5).map((sample, idx, arr) => {
            const x = 20 + (idx / Math.max(1, arr.length - 1)) * 370;
            return { x, y: densityToY(sample.densityPct) };
          })
        : [
            { x: 20, y: densityToY(currentDensity * 0.78) },
            { x: 140, y: densityToY(currentDensity * 0.86) },
            { x: 265, y: densityToY(currentDensity * 0.93) },
            { x: 390, y: densityToY(currentDensity) },
          ];
    const nowPt = histPoints[histPoints.length - 1] ?? { x: 390, y: densityToY(currentDensity) };
    const pred15Pct = chartZone
      ? getPredictedPct(chartZone.id, chartZone.predicted15mPct)
      : currentDensity;
    const pred30Pct =
      chartZone && predictionsByZone[chartZone.id]
        ? Math.round(predictionsByZone[chartZone.id].prediction30m.predictedDensityPct)
        : chartZone?.predicted30mPct ?? currentDensity;
    const targetPct = horizon === "15m" ? pred15Pct : pred30Pct;
    const midPct = horizon === "15m" ? (currentDensity + pred15Pct) / 2 : pred15Pct;
    const forecastMidY = Math.round(densityToY(midPct));
    const forecastEndY = Math.round(densityToY(targetPct));
    const actualPath = histPoints
      .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");
    return {
      actualPath,
      nowY: Math.round(nowPt.y),
      forecastMidY,
      forecastEndY,
    };
  }, [chartZone, horizon, occupancyHistoryByZone, predictionsByZone]);

  return (
    <main className="flex-1 p-5 lg:p-7 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold text-[#dce2f8]">
            Crowd Intelligence & Prediction
          </h1>
          <p className="text-[13px] text-[#c3c6d7] mt-1">
            Machine learning telemetry forecasting and visitor flow projection
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-[#191f2f] p-1 rounded-xl border border-[#434655]">
            {(["15m", "30m"] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizon(h)}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  horizon === h
                    ? "bg-[#2563eb] text-[#eeefff]"
                    : "text-[#c3c6d7] hover:text-[#dce2f8]"
                }`}
              >
                {h === "15m" ? "15 min" : "30 min"}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter prediction by zone"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="bg-[#191f2f] border border-[#434655] text-[#dce2f8] text-[13px] rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#4cd7f6] cursor-pointer"
          >
            <option value="all">All Zones / North Pole Main & Ice Rink</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#c3c6d7]">
            <span className="text-[12px] font-medium">Model Confidence</span>
            <CheckCircle2 className="w-4 h-4 text-[#4cd7f6]" />
          </div>
          <div className="mt-3">
            <h3 className="text-[22px] font-semibold text-[#dce2f8] tabular-nums">
              {confidencePct}%{" "}
              <span className="text-[#4cd7f6] text-[13px] font-normal">
                {confidencePct >= 80 ? "High Confidence" : "Baseline"}
              </span>
            </h3>
            <p className="text-[12px] text-[#c3c6d7] mt-1">
              {chartPred?.method ?? "deterministic-linear-trend-v1"} ({trendPerMin >= 0 ? "+" : ""}
              {trendPerMin.toFixed(1)}/min)
            </p>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#c3c6d7]">
            <span className="text-[12px] font-medium">Peak Arrival Window</span>
            <Clock className="w-4 h-4 text-[#b4c5ff]" />
          </div>
          <div className="mt-3">
            <h3 className="text-[22px] font-semibold text-[#dce2f8] tabular-nums">
              18:00 – 18:45 <span className="text-[13px] font-normal text-[#c3c6d7]">EST</span>
            </h3>
            <p className="text-[12px] text-[#4cd7f6] mt-1 tabular-nums">
              Projected influx surge of +4,500 visitors.
            </p>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#c3c6d7]">
            <span className="text-[12px] font-medium">Critical Risk Zones</span>
            <AlertTriangle className="w-4 h-4 text-[#ffb4ab]" />
          </div>
          <div className="mt-3">
            <h3 className="text-[22px] font-semibold text-[#ffb4ab] tabular-nums">
              {criticalRiskZones.length} Zones
            </h3>
            <p className="text-[12px] text-[#c3c6d7] mt-1">
              Projected to reach &gt;90% capacity within {horizon}.
            </p>
          </div>
        </div>

        <div className="bg-[#191f2f] p-4 rounded-xl border border-[#434655] flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#c3c6d7]">
            <span className="text-[12px] font-medium">AI Mitigation Status</span>
            <Bot className="w-4 h-4 text-[#7bd0ff]" />
          </div>
          <div className="mt-3">
            <h3 className="text-[22px] font-semibold text-[#dce2f8] tabular-nums">
              {activeDiversionsCount} Routes Diverted
            </h3>
            <p className="text-[12px] text-[#7bd0ff] mt-1">
              Automated balancing active across sector nodes.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Occupancy Timeline & Predictive Inflow Forecast */}
          <div className="bg-[#191f2f] p-6 rounded-xl border border-[#434655]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-[18px] font-semibold text-[#dce2f8]">
                  Occupancy Timeline & Predictive Inflow Forecast
                </h3>
                <p className="text-[13px] text-[#c3c6d7]">
                  Real-time telemetry convergence against simulation vectors ({horizon} window)
                </p>
              </div>
              <div className="flex items-center gap-4 text-[12px] text-[#c3c6d7]">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#2563eb]" />
                  Actual (Past)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#4cd7f6]" />
                  Forecast ({horizon})
                </span>
              </div>
            </div>

            <div className="h-60 w-full relative flex items-end pt-4">
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-20 pb-8">
                <div className="border-b border-[#8d90a0] w-full" />
                <div className="border-b border-[#8d90a0] w-full" />
                <div className="border-b border-[#8d90a0] w-full" />
                <div className="border-b border-[#8d90a0] w-full" />
              </div>

              <svg
                className="w-full h-full pb-8 overflow-visible"
                preserveAspectRatio="none"
                viewBox="0 0 600 200"
              >
                <path
                  d={`M 390 ${Math.max(10, chartGeometry.nowY - 12)} Q 460 ${
                    chartGeometry.forecastMidY - 18
                  } 570 ${chartGeometry.forecastEndY - 20} L 570 ${
                    chartGeometry.forecastEndY + 24
                  } Q 460 ${chartGeometry.forecastMidY + 20} 390 ${
                    chartGeometry.nowY + 14
                  } Z`}
                  fill="#4cd7f6"
                  opacity="0.14"
                />
                <path
                  d={chartGeometry.actualPath}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth="3"
                />
                <path
                  d={`M 390 ${chartGeometry.nowY} Q 465 ${chartGeometry.forecastMidY} 570 ${chartGeometry.forecastEndY}`}
                  fill="none"
                  stroke="#4cd7f6"
                  strokeDasharray="6,4"
                  strokeWidth="3"
                />
                <circle cx="390" cy={chartGeometry.nowY} fill="#4cd7f6" r="5" />
                <circle cx="570" cy={chartGeometry.forecastEndY} fill="#4cd7f6" r="4" />
              </svg>

              <div className="absolute bottom-0 inset-x-0 flex justify-between text-[11px] text-[#c3c6d7] pt-2 border-t border-[#434655] tabular-nums">
                <span>-60m</span>
                <span>-30m</span>
                <span className="text-[#4cd7f6] font-semibold">Now ({chartZone?.shortName})</span>
                <span>+{horizon === "15m" ? "7.5m" : "15m"}</span>
                <span>+{horizon}</span>
              </div>
            </div>
          </div>

          {/* Zone-Wise Congestion Forecast Table */}
          <div className="bg-[#191f2f] rounded-xl border border-[#434655] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#434655] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[18px] font-semibold text-[#dce2f8]">
                  Zone-Wise Congestion Forecast
                </h3>
                <p className="text-[13px] text-[#c3c6d7]">
                  Live telemetry and predictive load balancing per sector
                </p>
              </div>
              <span className="text-[12px] text-[#c3c6d7] tabular-nums">
                {filteredZones.length} Active Zones Monitored
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#434655] text-[12px] text-[#c3c6d7] bg-[#151b2b]">
                    <th className="px-5 py-3 font-medium">Zone Name</th>
                    <th className="px-4 py-3 font-medium text-right">Current</th>
                    <th className="px-4 py-3 font-medium text-right">Max Capacity</th>
                    <th className="px-4 py-3 font-medium text-right">Predicted ({horizon})</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">AI Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#434655]/70 text-[13px]">
                  {filteredZones.map((zone) => {
                    const currentPct = Math.round((zone.occupancy / zone.capacity) * 100);
                    const predPct = getPredictedPct(
                      zone.id,
                      horizon === "15m" ? zone.predicted15mPct : zone.predicted30mPct
                    );
                    const status = getZoneStatus(zone);
                    const isCritical = status === "Overload" || predPct >= 100;

                    return (
                      <tr
                        key={zone.id}
                        className={`hover:bg-[#232a3a] transition-colors ${
                          isCritical ? "bg-[#93000a]/10" : ""
                        }`}
                      >
                        <td className="px-5 py-3.5 font-medium text-[#dce2f8]">
                          {zone.name}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right tabular-nums font-medium ${
                            currentPct >= 100 ? "text-[#ffb4ab]" : "text-[#dce2f8]"
                          }`}
                        >
                          {currentPct}%
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-[#c3c6d7]">
                          {zone.capacity.toLocaleString()}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right tabular-nums font-semibold ${
                            predPct >= 100 ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
                          }`}
                        >
                          {predPct}%
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`text-[12px] font-medium ${
                              status === "Overload"
                                ? "text-[#ffb4ab]"
                                : status === "Warning"
                                ? "text-amber-300"
                                : status === "Moderate"
                                ? "text-[#7bd0ff]"
                                : "text-[#4cd7f6]"
                            }`}
                          >
                            {status === "Overload" ? "Critical Overload" : status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {zone.aiActionLabel === "Normal" || zone.aiActionLabel === "Monitoring" ? (
                            zone.diversionActive ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void toggleZoneDiversion(
                                    zone.id,
                                    `Diversion deactivated for ${zone.name}.`
                                  )
                                }
                                className="font-medium hover:underline cursor-pointer text-[#4cd7f6]"
                              >
                                Diverted (Clear)
                              </button>
                            ) : (
                              <span className="text-[#8d90a0]">{zone.aiActionLabel}</span>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void toggleZoneDiversion(
                                  zone.id,
                                  zone.diversionActive
                                    ? `Diversion deactivated for ${zone.name}.`
                                    : `${zone.aiActionLabel} executed for ${zone.name}.`
                                )
                              }
                              className={`font-medium hover:underline cursor-pointer ${
                                isCritical ? "text-[#ffb4ab]" : "text-[#b4c5ff]"
                              }`}
                            >
                              {zone.diversionActive ? "Diverted (Clear)" : zone.aiActionLabel}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-[#434655] pb-3">
              <h3 className="text-[17px] font-semibold text-[#dce2f8]">AI Congestion Insight</h3>
              <Bot className="w-5 h-5 text-[#4cd7f6]" />
            </div>

            <div className="bg-[#232a3a] p-4 rounded-xl border border-amber-500/35 flex flex-col gap-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-amber-300 font-semibold">Main Entrance Alert</span>
                <span className="text-[#c3c6d7] font-mono">Zone ID: {mainEntrance.code}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-[#c3c6d7] block">Current Occupancy</span>
                  <span className="text-[20px] font-semibold text-[#dce2f8] tabular-nums">
                    {mainCurrentPct}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[#c3c6d7] block">Predicted ({horizon})</span>
                  <span className="text-[20px] font-semibold text-amber-300 tabular-nums">
                    {mainPredictedPct}%
                  </span>
                </div>
              </div>
              <p className="text-[12px] text-amber-300 font-medium">
                High congestion expected shortly
              </p>
            </div>

            <p className="bg-[#151b2b] p-3.5 rounded-xl border border-[#434655] text-[13px] text-[#c3c6d7] leading-relaxed">
              &ldquo;Visitor arrival rate is increasing faster than departure rate near Gate A. The
              entrance may approach operational capacity within the {horizon} window.&rdquo;
            </p>

            <button
              type="button"
              onClick={() =>
                void toggleZoneDiversion(
                  mainEntrance.id,
                  mainEntrance.diversionActive
                    ? "Gate B diversion deactivated from Crowd Prediction."
                    : "Preventative Gate B diversion deployed from Crowd Prediction."
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] font-semibold text-[13px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>
                {mainEntrance.diversionActive
                  ? "Deactivate Gate B Diversion"
                  : "Deploy Preventative Gate B Diversion"}
              </span>
            </button>
          </div>

          <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-[#434655] pb-3">
              <h3 className="text-[17px] font-semibold text-[#dce2f8]">Model Parameters</h3>
              <SlidersHorizontal className="w-4 h-4 text-[#8d90a0]" />
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between p-3 bg-[#151b2b] rounded-lg border border-[#434655]">
                <div>
                  <p className="text-[13px] font-medium text-[#dce2f8]">Edge Sensor Cluster Sync</p>
                  <p className="text-[11px] text-[#4cd7f6]">Live telemetry stream active</p>
                </div>
                <span className="text-[13px] font-semibold text-[#4cd7f6] tabular-nums">
                  12ms
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-[#151b2b] rounded-lg border border-[#434655]">
                <div>
                  <p className="text-[13px] font-medium text-[#dce2f8]">Weather Weight</p>
                  <p className="text-[11px] text-[#c3c6d7]">-4°C Clear Conditions</p>
                </div>
                <span className="text-[13px] font-semibold text-[#ffb4ab] tabular-nums">
                  -8% linger
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-[#151b2b] rounded-lg border border-[#434655]">
                <div>
                  <p className="text-[13px] font-medium text-[#dce2f8]">Lighting Ceremony Impact</p>
                  <p className="text-[11px] text-[#c3c6d7]">Scheduled at 18:00 EST</p>
                </div>
                <span className="text-[13px] font-semibold text-[#7bd0ff] tabular-nums">
                  +35% surge
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#434655] flex items-center justify-between text-[12px]">
              <span className="text-[#c3c6d7]">Horizon: {horizon}</span>
              <button
                type="button"
                onClick={() => void handleRecalibrate()}
                disabled={recalibrating}
                className="text-[#4cd7f6] hover:underline flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recalibrating ? "animate-spin" : ""}`} />
                <span>{recalibrating ? "Recalibrating..." : "Recalibrate Model"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
