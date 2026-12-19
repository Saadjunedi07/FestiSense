import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Camera,
  Crosshair,
  Layers,
  Minus,
  Plus,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { ASSETS } from "../data/initialState";

type MapFilterMode = "all" | "heatmap" | "cctv" | "vectors";

export function LiveCrowdMap() {
  const {
    zones,
    selectedZoneId,
    setSelectedZoneId,
    getZoneStatus,
    incidents,
    toggleZoneDiversion,
    recordZoneOccupancy,
    occupancyHistoryByZone,
    fetchZoneOccupancyHistory,
  } = useFestiSense();

  const [filterMode, setFilterMode] = useState<MapFilterMode>("heatmap");
  const [zoom, setZoom] = useState<number>(1);
  const [showHeatmapLayer, setShowHeatmapLayer] = useState<boolean>(true);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) ?? zones[0],
    [zones, selectedZoneId]
  );

  const [occupancyDraft, setOccupancyDraft] = useState<number>(selectedZone.occupancy);
  const [recordingOccupancy, setRecordingOccupancy] = useState<boolean>(false);

  useEffect(() => {
    setOccupancyDraft(selectedZone.occupancy);
  }, [selectedZone.id, selectedZone.occupancy]);

  useEffect(() => {
    if (!selectedZone?.id) return;
    const controller = new AbortController();
    void fetchZoneOccupancyHistory(selectedZone.id, controller.signal);
    return () => controller.abort();
  }, [fetchZoneOccupancyHistory, selectedZone?.id]);

  const selectedPct = Math.round((selectedZone.occupancy / selectedZone.capacity) * 100);
  const selectedStatus = getZoneStatus(selectedZone);

  const relatedIncident = useMemo(
    () =>
      incidents.find(
        (inc) =>
          inc.status !== "Resolved" &&
          (inc.zoneId === selectedZone.id ||
            inc.zone.toLowerCase().includes(selectedZone.shortName.toLowerCase()) ||
            selectedZone.name.toLowerCase().includes(inc.zone.toLowerCase()))
      ),
    [incidents, selectedZone]
  );

  const projectionBars = useMemo(() => {
    const history = occupancyHistoryByZone[selectedZone.id] ?? [];
    if (history.length > 0) {
      return [
        ...history.slice(-5).map((sample) => Math.min(100, Math.max(8, Math.round(sample.densityPct)))),
        Math.min(100, Math.max(8, selectedZone.predicted15mPct)),
        Math.min(100, Math.max(8, selectedZone.predicted30mPct)),
      ];
    }
    const base = Math.min(100, selectedPct);
    const pred15 = Math.min(100, selectedZone.predicted15mPct);
    const pred30 = Math.min(100, selectedZone.predicted30mPct);
    return [
      Math.max(20, Math.round(base * 0.78)),
      Math.max(25, Math.round(base * 0.86)),
      Math.max(30, Math.round(base * 0.94)),
      base,
      pred15,
      pred30,
    ];
  }, [occupancyHistoryByZone, selectedPct, selectedZone]);

  return (
    <main className="flex-1 p-5 lg:p-6 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
      {/* Header + Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold text-[#dce2f8]">Live Crowd Map</h1>
          <p className="text-[13px] text-[#c3c6d7] mt-0.5">
            Real-time spatial telemetry and pedestrian flow vector analysis
          </p>
        </div>
        <div className="flex items-center gap-1.5 p-1 bg-[#151b2b] border border-[#434655] rounded-xl overflow-x-auto">
          {(
            [
              { id: "all", label: "All Zones" },
              { id: "heatmap", label: "Live Heatmap" },
              { id: "cctv", label: "CCTV Feeds" },
              { id: "vectors", label: "Flow Vectors" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filterMode === tab.id
                  ? "bg-[#2563eb] text-[#eeefff]"
                  : "text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Map + Right Sector Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        {/* Tactical Map Canvas */}
        <div className="lg:col-span-8 bg-[#191f2f] rounded-xl border border-[#434655] relative overflow-hidden min-h-[580px] flex flex-col">
          {/* Map Toolbar */}
          <div className="absolute top-4 right-4 z-20 flex flex-col gap-1 bg-[#151b2b]/95 backdrop-blur border border-[#434655] rounded-xl p-1 shadow-lg">
            <button
              type="button"
              title="Zoom In"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
              className="p-2 text-[#dce2f8] hover:text-[#4cd7f6] rounded-lg hover:bg-[#232a3a] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Zoom Out"
              onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.1).toFixed(2))))}
              className="p-2 text-[#dce2f8] hover:text-[#4cd7f6] rounded-lg hover:bg-[#232a3a] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <div className="h-px bg-[#434655] my-0.5" />
            <button
              type="button"
              title="Toggle Heatmap Overlay"
              onClick={() => setShowHeatmapLayer((s) => !s)}
              className={`p-2 rounded-lg cursor-pointer ${
                showHeatmapLayer
                  ? "text-[#4cd7f6] bg-[#2e3545]"
                  : "text-[#c3c6d7] hover:text-[#dce2f8]"
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Reset Map View"
              onClick={() => {
                setZoom(1);
                setShowHeatmapLayer(true);
              }}
              className="p-2 text-[#c3c6d7] hover:text-[#dce2f8] rounded-lg hover:bg-[#232a3a] cursor-pointer"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>

          {/* Scaled Map Layer */}
          <div
            className="relative flex-1 w-full h-full transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})` }}
          >
            <img
              src={ASSETS.tacticalMap}
              alt="Tactical Winter Wonderland Festival site map"
              className={`w-full h-full object-cover transition-opacity duration-200 ${
                showHeatmapLayer ? "opacity-85" : "opacity-45"
              }`}
              referrerPolicy="no-referrer"
            />

            {/* Flow Vectors Overlay */}
            {(filterMode === "vectors" || filterMode === "all") && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 800 500"
                preserveAspectRatio="none"
              >
                <defs>
                  <marker id="map-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L7,3 z" fill="#4cd7f6" />
                  </marker>
                </defs>
                <path
                  d="M 150 120 Q 320 140 530 235"
                  fill="none"
                  stroke="#4cd7f6"
                  strokeWidth="3"
                  strokeDasharray="8 5"
                  markerEnd="url(#map-arrow)"
                />
                <path
                  d="M 220 385 Q 400 330 540 250"
                  fill="none"
                  stroke="#ffb4ab"
                  strokeWidth="3"
                  strokeDasharray="8 5"
                  markerEnd="url(#map-arrow)"
                />
                <path
                  d="M 260 250 Q 420 360 600 385"
                  fill="none"
                  stroke="#7bd0ff"
                  strokeWidth="2.5"
                  strokeDasharray="5 5"
                  markerEnd="url(#map-arrow)"
                />
              </svg>
            )}

            {/* Gate A Indicator */}
            <div className="absolute top-5 left-5 bg-[#2563eb]/25 border border-[#b4c5ff]/50 text-[#dbe1ff] px-3 py-1 rounded-lg text-[11px] font-semibold tracking-wide backdrop-blur-md">
              GATE A (IN) · {Math.round(zoom * 100)}%
            </div>

            {/* Interactive Zone Cards on Map */}
            {zones.map((zone) => {
              const pct = Math.round((zone.occupancy / zone.capacity) * 100);
              const status = getZoneStatus(zone);
              const isSelected = zone.id === selectedZone.id;
              const statusColor =
                status === "Overload"
                  ? "text-[#ffb4ab]"
                  : status === "Warning"
                  ? "text-amber-300"
                  : status === "Moderate"
                  ? "text-[#7bd0ff]"
                  : "text-[#4cd7f6]";
              const barColor =
                status === "Overload"
                  ? "bg-[#ffb4ab]"
                  : status === "Warning"
                  ? "bg-amber-400"
                  : status === "Moderate"
                  ? "bg-[#7bd0ff]"
                  : "bg-[#4cd7f6]";

              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                  style={{
                    left: `${zone.mapPosition.xPct}%`,
                    top: `${zone.mapPosition.yPct}%`,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-52 text-left bg-[#151b2b]/95 backdrop-blur-md rounded-xl p-3 shadow-lg transition-all cursor-pointer ${
                    isSelected
                      ? "border-2 border-[#4cd7f6] ring-2 ring-[#4cd7f6]/20 z-10"
                      : "border border-[#434655] hover:border-[#b4c5ff]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[13px] font-semibold text-[#dce2f8] truncate">
                      {zone.shortName}
                    </span>
                    <span className={`text-[11px] font-semibold shrink-0 ${statusColor}`}>
                      {status}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#c3c6d7] tabular-nums">
                    {zone.occupancy.toLocaleString()} / {zone.capacity.toLocaleString()} ({pct}%)
                  </div>
                  <div className="w-full bg-[#2e3545] h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className={`${barColor} h-full rounded-full`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  {filterMode === "cctv" && (
                    <div className="mt-2 pt-1.5 border-t border-[#434655] flex items-center justify-between text-[11px] text-[#4cd7f6]">
                      <span className="flex items-center gap-1">
                        <Camera className="w-3 h-3" /> CAM-{zone.code}
                      </span>
                      <span className="font-mono">30 fps</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Map Coordinate Bar */}
          <div className="bg-[#151b2b]/95 border-t border-[#434655] px-4 py-2.5 flex flex-wrap justify-between items-center gap-2 text-[11px] text-[#c3c6d7] font-mono tabular-nums z-20">
            <div className="flex items-center gap-4">
              <span>GPS Lat: 78.223° N</span>
              <span>Lon: 15.646° E</span>
              <span className="text-[#4cd7f6]">Active Vectors: 14 Streams</span>
            </div>
            <span>Selected Sector: {selectedZone.code}</span>
          </div>
        </div>

        {/* Right Sector Inspector Panel */}
        <aside className="lg:col-span-4 bg-[#191f2f] rounded-xl border border-[#434655] p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#c3c6d7] tracking-wide">
                  Sector Inspector · {selectedZone.code}
                </p>
                <h3 className="text-[19px] font-semibold text-[#dce2f8] mt-0.5">
                  {selectedZone.name}
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                  selectedStatus === "Overload"
                    ? "bg-[#93000a] text-[#ffdad6]"
                    : selectedStatus === "Warning"
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-[#03b5d3]/20 text-[#4cd7f6]"
                }`}
              >
                {selectedStatus === "Overload" ? "Critical Overload" : selectedStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#232a3a] p-3.5 rounded-xl border border-[#434655]">
                <span className="text-[11px] text-[#c3c6d7]">Current Occupancy</span>
                <p
                  className={`text-[22px] font-semibold mt-1 tabular-nums ${
                    selectedStatus === "Overload" ? "text-[#ffb4ab]" : "text-[#dce2f8]"
                  }`}
                >
                  {selectedZone.occupancy.toLocaleString()}
                </p>
              </div>
              <div className="bg-[#232a3a] p-3.5 rounded-xl border border-[#434655]">
                <span className="text-[11px] text-[#c3c6d7]">Max Capacity</span>
                <p className="text-[22px] font-semibold text-[#dce2f8] mt-1 tabular-nums">
                  {selectedZone.capacity.toLocaleString()}
                </p>
              </div>
              <div className="bg-[#232a3a] p-3.5 rounded-xl border border-[#434655]">
                <span className="text-[11px] text-[#c3c6d7]">Occupancy Rate</span>
                <p
                  className={`text-[20px] font-semibold mt-1 tabular-nums ${
                    selectedStatus === "Overload" ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
                  }`}
                >
                  {selectedPct}%
                </p>
              </div>
              <div className="bg-[#232a3a] p-3.5 rounded-xl border border-[#434655]">
                <span className="text-[11px] text-[#c3c6d7]">Flow Rate</span>
                <p className="text-[20px] font-semibold text-[#4cd7f6] mt-1 tabular-nums">
                  +{selectedZone.flowRatePerMin}/min
                </p>
              </div>
            </div>

            {/* Occupancy History & 30m Projection */}
            <div className="bg-[#232a3a] p-4 rounded-xl border border-[#434655]">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[13px] font-medium text-[#dce2f8]">
                  History &amp; 30m Projection
                </span>
                <span className="text-[12px] text-[#4cd7f6] font-medium tabular-nums">
                  +15m: {selectedZone.predicted15mPct}% · +30m: {selectedZone.predicted30mPct}%
                </span>
              </div>
              <div className="h-16 w-full flex items-end gap-1.5">
                {projectionBars.map((val, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t transition-all ${
                      val >= 95
                        ? "bg-[#ffb4ab]"
                        : val >= 75
                        ? "bg-[#4cd7f6]"
                        : "bg-[#2563eb]/70"
                    }`}
                    style={{ height: `${val}%` }}
                  />
                ))}
              </div>
            </div>

            {/* Simulated Live Occupancy Recording */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setRecordingOccupancy(true);
                try {
                  await recordZoneOccupancy(selectedZone.id, occupancyDraft);
                } finally {
                  setRecordingOccupancy(false);
                }
              }}
              className="bg-[#232a3a] p-3.5 rounded-xl border border-[#434655] space-y-2"
            >
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#dce2f8]">Record Simulated Occupancy</span>
                <span className="text-[11px] text-[#8d90a0] tabular-nums">
                  Cap: {selectedZone.capacity.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={1500000}
                  aria-label="Simulated zone occupancy"
                  value={occupancyDraft}
                  onChange={(e) => setOccupancyDraft(Math.max(0, Number(e.target.value) || 0))}
                  className="flex-1 bg-[#151b2b] border border-[#434655] rounded-lg px-2.5 py-1.5 text-[13px] text-[#dce2f8] tabular-nums focus:outline-none focus:border-[#4cd7f6]"
                />
                <button
                  type="submit"
                  disabled={recordingOccupancy}
                  className="px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {recordingOccupancy ? "Saving..." : "Update"}
                </button>
              </div>
            </form>

            {/* Active Incident if any */}
            {relatedIncident && (
              <div className="bg-[#232a3a] p-4 rounded-xl border border-[#ffb4ab]/35">
                <div className="flex items-center gap-2 text-[#ffb4ab] mb-1">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span className="text-[13px] font-semibold">
                    Active Incident {relatedIncident.id}
                  </span>
                </div>
                <p className="text-[12px] text-[#c3c6d7] leading-relaxed">
                  {relatedIncident.description}
                </p>
              </div>
            )}
          </div>

          {/* AI Recommendation Box */}
          <div className="bg-[#232a3a] border border-[#b4c5ff]/35 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[#4cd7f6]">
              <Bot className="w-4 h-4" />
              <span className="text-[12px] font-semibold tracking-wide">
                AI Recommendation
              </span>
            </div>
            <p className="text-[13px] text-[#dce2f8] leading-relaxed">
              {selectedZone.aiRecommendation}
            </p>
            <button
              type="button"
              onClick={() =>
                void toggleZoneDiversion(
                  selectedZone.id,
                  selectedZone.diversionActive
                    ? `Deactivated diversion for ${selectedZone.name}.`
                    : `Executed diversion for ${selectedZone.name}: ${selectedZone.aiActionLabel}`
                )
              }
              className={`w-full font-semibold py-2.5 px-4 rounded-xl text-[13px] transition-colors cursor-pointer ${
                selectedZone.diversionActive
                  ? "bg-[#93000a]/50 hover:bg-[#93000a]/75 text-[#ffdad6] border border-[#ffb4ab]/40"
                  : "bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff]"
              }`}
            >
              {selectedZone.diversionActive
                ? "Deactivate Route Diversion"
                : "Execute Route Diversion"}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
