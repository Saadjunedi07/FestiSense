import { useEffect, useMemo, useState } from "react";
import {
  Accessibility,
  AlertTriangle,
  Bot,
  Flag,
  Map as MapIcon,
  Navigation,
  Radio,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { ASSETS, ROUTE_OPTIONS } from "../data/initialState";
import { RoutePreference } from "../types/festisense";
import { organizerApi } from "../api/organizerApi";
import type { ApiRouteResponse } from "../api/types";

const LOCATIONS = [
  "Main Gate MP-01 (North Terminal)",
  "Christmas Market Plaza (CM-02)",
  "Gingerbread Food Court (FC-04)",
  "Aurora Ice Rink & Main Stage (IR-03)",
  "Family Wonderland Zone (FW-05)",
];

const LOCATION_NODE_IDS: Record<string, string> = {
  "Main Gate MP-01 (North Terminal)": "zone-main-entrance",
  "Christmas Market Plaza (CM-02)": "zone-christmas-market",
  "Gingerbread Food Court (FC-04)": "zone-food-court",
  "Aurora Ice Rink & Main Stage (IR-03)": "main-stage",
  "Family Wonderland Zone (FW-05)": "zone-family",
};

export function SmartRoutePlanner() {
  const { zones, deployZoneDiversion } = useFestiSense();
  const [startLocation, setStartLocation] = useState(LOCATIONS[0]);
  const [destination, setDestination] = useState(LOCATIONS[3]);
  const [preference, setPreference] = useState<RoutePreference>("fastest");
  const [selectedRouteId, setSelectedRouteId] = useState<string>("route-a");
  const [mapViewMode, setMapViewMode] = useState<"node" | "heatmap">("heatmap");
  const [filters, setFilters] = useState({
    avoidFoodCourt: true,
    wideCorridors: false,
    stepFree: false,
  });
  const [liveRouteData, setLiveRouteData] = useState<ApiRouteResponse | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void organizerApi.recommendRoute({
      origin_id: LOCATION_NODE_IDS[startLocation],
      destination_id: LOCATION_NODE_IDS[destination],
      preference,
      accessibility_required: filters.stepFree || preference === "accessibility",
      max_alternatives: 3,
    }, controller.signal).then((response) => {
      setLiveRouteData(response);
      setRouteError(null);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setRouteError(error instanceof Error ? error.message : "Unable to refresh shared routes.");
      }
    });
    return () => controller.abort();
  }, [destination, filters.stepFree, preference, startLocation]);

  const fallbackRoutes = useMemo(() => {
    return [...ROUTE_OPTIONS].sort((a, b) => {
      const aMatch = a.recommendedFor.includes(preference) ? 1 : 0;
      const bMatch = b.recommendedFor.includes(preference) ? 1 : 0;
      if (aMatch !== bMatch) return bMatch - aMatch;
      if (filters.avoidFoodCourt) return a.congestedZonesCount - b.congestedZonesCount;
      return a.estMinutes - b.estMinutes;
    });
  }, [preference, filters.avoidFoodCourt]);

  const orderedRoutes = useMemo(() => {
    if (!liveRouteData?.routes.length) return fallbackRoutes;
    return liveRouteData.routes.map((route, index) => {
      const visual = ROUTE_OPTIONS[index % ROUTE_OPTIONS.length];
      return {
        ...visual,
        id: route.route_id,
        tag: route.simulated ? "SIMULATED API" : visual.tag,
        name: route.rationale,
        estMinutes: Math.max(1, Math.round(route.estimated_duration_minutes)),
        distanceMeters: route.total_distance_meters,
        congestedZonesCount: route.crowd_exposure_pct >= 75 ? 1 : 0,
        crowdExposureLabel: `${Math.round(route.crowd_exposure_pct)}% shared crowd exposure`,
        crowdExposurePct: route.crowd_exposure_pct,
        accessibilityNote: route.accessibility_compliant ? "Step-free route verified" : visual.accessibilityNote,
        rationale: route.steps.map((step) => step.instruction).join(" "),
        recommendedFor: [route.preference as RoutePreference],
      };
    });
  }, [fallbackRoutes, liveRouteData]);

  const activeRoute = useMemo(
    () => orderedRoutes.find((r) => r.id === selectedRouteId) ?? orderedRoutes[0],
    [orderedRoutes, selectedRouteId]
  );

  const handleSelectPreference = (pref: RoutePreference) => {
    setPreference(pref);
    const best = orderedRoutes.find((r) => r.recommendedFor.includes(pref));
    if (best) setSelectedRouteId(best.id);
  };

  const foodCourtZone = useMemo(
    () => zones.find((z) => z.id === "zone-food-court"),
    [zones]
  );
  const foodCourtPct = foodCourtZone
    ? Math.round((foodCourtZone.occupancy / Math.max(1, foodCourtZone.capacity)) * 100)
    : 116;

  const handleBroadcastRoute = () => {
    void deployZoneDiversion(
      "zone-food-court",
      `Broadcasted "${activeRoute.name}" (${activeRoute.estMinutes}m) from ${startLocation} to ${destination}.`,
      true
    );
  };

  return (
    <main className="flex-1 p-5 lg:p-8 flex flex-col gap-6 max-w-[1600px] w-full mx-auto">
      <div>
        <h1 className="text-[24px] font-semibold text-[#dce2f8]">Smart Route Planner</h1>
        <p className="text-[14px] text-[#c3c6d7] mt-1">
          Dynamic AI pedestrian routing, bottleneck avoidance, and crowd-optimized pathfinding
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Map & Route Parameters */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-[#151b2b] rounded-xl border border-[#434655] p-4 flex flex-col gap-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-2">
                <MapIcon className="w-4 h-4 text-[#4cd7f6]" />
                <span className="text-[15px] font-medium text-[#dce2f8]">
                  Interactive Festival Map & Telemetry
                </span>
              </div>
              <div className="flex gap-1.5 p-1 bg-[#0c1322] rounded-lg border border-[#434655]">
                <button
                  type="button"
                  onClick={() => setMapViewMode("node")}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                    mapViewMode === "node"
                      ? "bg-[#2563eb] text-[#eeefff]"
                      : "text-[#c3c6d7] hover:text-[#dce2f8]"
                  }`}
                >
                  Node View
                </button>
                <button
                  type="button"
                  onClick={() => setMapViewMode("heatmap")}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                    mapViewMode === "heatmap"
                      ? "bg-[#2563eb] text-[#eeefff]"
                      : "text-[#c3c6d7] hover:text-[#dce2f8]"
                  }`}
                >
                  Heatmap Overlay
                </button>
              </div>
            </div>

            <div className="relative w-full h-[380px] rounded-xl overflow-hidden border border-[#434655] bg-[#070e1d]">
              <img
                src={ASSETS.heatmapOverview}
                alt="Festival corridor routing telemetry map"
                className={`w-full h-full object-cover transition-opacity duration-200 ${
                  mapViewMode === "heatmap" ? "opacity-80" : "opacity-35"
                }`}
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-[#0c1322]/35" />

              {/* SVG Route Paths */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 700 380">
                {orderedRoutes.map((route) => {
                  const isActive = route.id === activeRoute.id;
                  return (
                    <path
                      key={route.id}
                      d={route.svgPath}
                      fill="none"
                      stroke={route.strokeColor}
                      strokeWidth={isActive ? 5 : 2.5}
                      strokeDasharray={isActive ? "8 5" : undefined}
                      opacity={isActive ? 1 : 0.45}
                    />
                  );
                })}
              </svg>

              {/* Origin Pin */}
              <div className="absolute top-12 left-10 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-[#2563eb] text-[#eeefff] flex items-center justify-center border-2 border-[#0c1322] shadow-lg">
                  <Navigation className="w-4 h-4" />
                </div>
                <span className="bg-[#0c1322]/90 px-2 py-0.5 rounded text-[11px] font-semibold mt-1 border border-[#434655]">
                  {startLocation.split(" (")[0]}
                </span>
              </div>

              {/* Congestion Marker */}
              <div className="absolute top-28 right-36 bg-[#93000a]/90 text-[#ffdad6] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border border-[#ffb4ab]/40 shadow-md">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Food Court · {foodCourtPct}% Capacity</span>
              </div>

              {/* Destination Pin */}
              <div className="absolute bottom-12 right-14 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-[#03b5d3] text-[#003640] flex items-center justify-center border-2 border-[#0c1322] shadow-lg">
                  <Flag className="w-4 h-4" />
                </div>
                <span className="bg-[#0c1322]/90 px-2 py-0.5 rounded text-[11px] font-semibold mt-1 border border-[#434655]">
                  {destination.split(" (")[0]}
                </span>
              </div>
            </div>

            {/* Quick Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-[#c3c6d7]">Quick Filters:</span>
                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, avoidFoodCourt: !f.avoidFoodCourt }))
                  }
                  className={`px-3 py-1 rounded-lg text-[12px] border transition-colors cursor-pointer ${
                    filters.avoidFoodCourt
                      ? "bg-[#2563eb]/20 border-[#b4c5ff]/50 text-[#b4c5ff]"
                      : "bg-[#2e3545] border-[#434655] text-[#c3c6d7]"
                  }`}
                >
                  Avoid Food Court
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFilters((f) => ({ ...f, wideCorridors: !f.wideCorridors }))
                  }
                  className={`px-3 py-1 rounded-lg text-[12px] border transition-colors cursor-pointer ${
                    filters.wideCorridors
                      ? "bg-[#2563eb]/20 border-[#b4c5ff]/50 text-[#b4c5ff]"
                      : "bg-[#2e3545] border-[#434655] text-[#c3c6d7]"
                  }`}
                >
                  Wide Corridors
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, stepFree: !f.stepFree }))}
                  className={`px-3 py-1 rounded-lg text-[12px] border transition-colors cursor-pointer ${
                    filters.stepFree
                      ? "bg-[#2563eb]/20 border-[#b4c5ff]/50 text-[#b4c5ff]"
                      : "bg-[#2e3545] border-[#434655] text-[#c3c6d7]"
                  }`}
                >
                  Step-Free
                </button>
              </div>
              <span className="text-[12px] text-[#4cd7f6]">Updated real-time</span>
            </div>
          </div>

          {/* Route Parameters & Preferences */}
          <div className="bg-[#151b2b] rounded-xl border border-[#434655] p-5 flex flex-col gap-4">
            <h3 className="text-[16px] font-semibold text-[#dce2f8]">
              Route Parameters & Preferences
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#c3c6d7] tracking-wide">
                  Start Location
                </label>
                <select
                  value={startLocation}
                  onChange={(e) => setStartLocation(e.target.value)}
                  className="bg-[#232a3a] border border-[#434655] rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#c3c6d7] tracking-wide">
                  Destination
                </label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="bg-[#232a3a] border border-[#434655] rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <span className="text-[11px] font-medium text-[#c3c6d7] tracking-wide">
                Optimization Profile
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    { id: "fastest", label: "Fastest Route" },
                    { id: "least_crowded", label: "Least Crowded" },
                    { id: "accessibility", label: "Accessibility" },
                    { id: "family", label: "Family-friendly" },
                  ] as const
                ).map((opt) => {
                  const selected = preference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPreference(opt.id)}
                      className={`p-2.5 rounded-xl border text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? "bg-[#2563eb] text-[#eeefff] border-[#b4c5ff]/50"
                          : "bg-[#232a3a] text-[#dce2f8] border-[#434655] hover:bg-[#2e3545]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: AI Route Alternatives */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h3 className="text-[16px] font-semibold text-[#dce2f8]">AI Route Alternatives</h3>
            <span className="text-[12px] text-[#c3c6d7] tabular-nums">
              {orderedRoutes.length} options calculated
            </span>
          </div>

          {routeError && (
            <div
              role="alert"
              className="bg-[#93000a]/25 border border-[#ffb4ab]/40 rounded-xl px-3.5 py-2.5 text-[12px] text-[#ffdad6]"
            >
              Shared routing API unavailable: {routeError}. Showing fallback options.
            </div>
          )}

          {orderedRoutes.map((route, idx) => {
            const isSelected = route.id === activeRoute.id;
            const isRecommended = idx === 0;

            return (
              <button
                key={route.id}
                type="button"
                onClick={() => setSelectedRouteId(route.id)}
                className={`w-full text-left bg-[#151b2b] rounded-xl p-4 flex flex-col gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? "border-2 border-[#b4c5ff] shadow-md"
                    : "border border-[#434655] opacity-90 hover:opacity-100"
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#4cd7f6]">
                      <span>{route.tag}</span>
                      {isRecommended && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#b4c5ff]">Recommended by AI</span>
                        </>
                      )}
                    </div>
                    <h4 className="text-[18px] font-semibold text-[#dce2f8] mt-0.5">
                      {route.name}
                    </h4>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[20px] font-semibold text-[#4cd7f6] tabular-nums">
                      {route.estMinutes}m
                    </span>
                    <p className="text-[11px] text-[#c3c6d7]">Est. Time</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#434655] text-[12px]">
                  <div>
                    <p className="text-[#c3c6d7]">Distance</p>
                    <p className="font-semibold text-[#dce2f8] tabular-nums mt-0.5">
                      {route.distanceMeters.toLocaleString()}m
                    </p>
                  </div>
                  <div>
                    <p className="text-[#c3c6d7]">Congested Zones</p>
                    <p
                      className={`font-semibold tabular-nums mt-0.5 ${
                        route.congestedZonesCount > 0 ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
                      }`}
                    >
                      {route.congestedZonesCount} {route.congestedZonesCount === 1 ? "Zone" : "Zones"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#c3c6d7]">Crowd Exposure</p>
                    <p className="font-semibold text-[#b4c5ff] tabular-nums mt-0.5">
                      {route.crowdExposureLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[12px] text-[#c3c6d7]">
                  <Accessibility className="w-4 h-4 text-[#4cd7f6] shrink-0" />
                  <span>{route.accessibilityNote}</span>
                </div>
              </button>
            );
          })}

          {/* AI Decision Rationale */}
          <div className="bg-[#191f2f] rounded-xl border border-[#b4c5ff]/35 p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[#b4c5ff] font-semibold text-[14px]">
              <Bot className="w-4 h-4" />
              <span>AI Decision Rationale</span>
            </div>
            <p className="text-[13px] text-[#c3c6d7] leading-relaxed">
              {activeRoute.rationale}
            </p>
          </div>

          <button
            type="button"
            onClick={handleBroadcastRoute}
            className="w-full py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] rounded-xl font-semibold text-[13px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Radio className="w-4 h-4" />
            <span>Broadcast Route Guidance to Sector Nodes</span>
          </button>
        </div>
      </div>
    </main>
  );
}
