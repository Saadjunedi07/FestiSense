import type {
  CrowdAnalytics,
  DashboardAnalytics,
  FestivalZone,
  Incident,
  IncidentAnalytics,
  IncidentStatus,
  OccupancyHistorySample,
  ZonePredictionHorizon,
  ZonePredictionSummary,
  ZoneStatus,
} from "../types/festisense";
import type {
  ApiCrowdAnalytics,
  ApiDashboardAnalytics,
  ApiIncident,
  ApiIncidentAnalytics,
  ApiOccupancyRecord,
  ApiPrediction,
  ApiZone,
  ApiZonePredictionSummary,
} from "./types";

const statusMap: Record<string, ZoneStatus> = {
  Optimal: "Optimal",
  Moderate: "Moderate",
  Warning: "Warning",
  Overload: "Overload",
};

export function toZonePredictionHorizon(api: ApiPrediction): ZonePredictionHorizon {
  return {
    zoneId: api.zone_id,
    horizonMinutes: api.horizon_minutes,
    currentOccupancy: api.current_occupancy,
    predictedOccupancy: api.predicted_occupancy,
    capacity: api.capacity,
    currentDensityPct: api.current_density_pct,
    predictedDensityPct: api.predicted_density_pct,
    trendPerMinute: api.trend_per_minute,
    densityStatus: statusMap[api.density_status] ?? "Optimal",
    confidence: api.confidence,
    method: api.method,
    simulated: api.simulated,
    asOf: api.as_of,
  };
}

export function toZonePredictionSummary(api: ApiZonePredictionSummary): ZonePredictionSummary {
  return {
    zoneId: api.zone_id,
    zoneName: api.zone_name,
    prediction15m: toZonePredictionHorizon(api.prediction_15m),
    prediction30m: toZonePredictionHorizon(api.prediction_30m),
  };
}

export function toOccupancyHistorySample(api: ApiOccupancyRecord): OccupancyHistorySample {
  return {
    zoneId: api.zone_id,
    occupancy: api.occupancy,
    capacity: api.capacity,
    densityPct: api.density_pct,
    observedAt: api.observed_at,
    source: api.source,
    simulated: api.simulated,
  };
}

export function toFestivalZone(
  api: ApiZone,
  prediction15m?: ApiPrediction | ZonePredictionHorizon,
  prediction30m?: ApiPrediction | ZonePredictionHorizon
): FestivalZone {
  const densityStatus = statusMap[api.density_status] ?? "Optimal";
  const pred15 =
    prediction15m && "predicted_density_pct" in prediction15m
      ? prediction15m.predicted_density_pct
      : prediction15m?.predictedDensityPct;
  const pred30 =
    prediction30m && "predicted_density_pct" in prediction30m
      ? prediction30m.predicted_density_pct
      : prediction30m?.predictedDensityPct;
  return {
    id: api.id,
    code: api.code,
    name: api.name,
    shortName: api.short_name,
    description: api.description,
    occupancy: api.occupancy,
    capacity: api.capacity,
    predicted15mPct: Math.round(pred15 ?? api.density_pct),
    predicted30mPct: Math.round(pred30 ?? api.density_pct),
    flowRatePerMin: api.flow_rate_per_min,
    dwellTimeMins: api.dwell_time_mins,
    totalFootfall: api.total_footfall,
    sensorId: api.sensor_id,
    accessibilityNotes: api.accessibility_notes,
    densityPct: api.density_pct,
    densityStatus,
    diversionActive: api.diversion_active,
    simulated: api.simulated,
    asOf: api.as_of,
    aiRecommendation:
      api.accessibility_notes ||
      `Simulated ${densityStatus.toLowerCase()} telemetry is available for this zone.`,
    aiActionLabel:
      densityStatus === "Overload" || densityStatus === "Warning" ? "Review Route" : "Monitoring",
    mapPosition: { xPct: api.map_position.x_pct, yPct: api.map_position.y_pct },
  };
}

export function toDashboardAnalytics(api: ApiDashboardAnalytics): DashboardAnalytics {
  return {
    totalOccupancy: api.total_occupancy,
    totalCapacity: api.total_capacity,
    overallDensityPct: api.overall_density_pct,
    totalFootfall: api.total_footfall,
    activeIncidents: api.active_incidents,
    zoneStatusCounts: api.zone_status_counts,
    simulated: api.simulated,
    asOf: api.as_of,
  };
}

export function toCrowdAnalytics(api: ApiCrowdAnalytics): CrowdAnalytics {
  return {
    densityDistribution: api.density_distribution,
    averageDensityPct: api.average_density_pct,
    busiestZoneId: api.busiest_zone_id,
    busiestZoneName: api.busiest_zone_name,
    simulated: api.simulated,
    asOf: api.as_of,
  };
}

export function toIncidentAnalytics(api: ApiIncidentAnalytics): IncidentAnalytics {
  return {
    totalIncidents: api.total_incidents,
    activeByPriority: api.active_by_priority,
    statusCounts: api.status_counts,
    simulated: api.simulated,
    asOf: api.as_of,
  };
}

function displayTime(iso: string): string {
  return (
    new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(new Date(iso)) + " UTC"
  );
}

export function toIncident(api: ApiIncident): Incident {
  return {
    id: api.id,
    type: api.type,
    zoneId: api.zone_id,
    zone: api.zone_name,
    sectorDetail: api.sector_detail,
    priority: api.priority,
    reportedTime: displayTime(api.reported_at),
    status: api.status as IncidentStatus,
    assignedStaff: api.assigned_staff,
    description: api.description,
    aiRecommendation: "Simulated incident workflow data is synchronized from the shared backend.",
    timeline: api.timeline.map((entry) => ({
      time: displayTime(entry.at),
      note: entry.note,
      tone: entry.source.includes("sensor")
        ? "warning"
        : api.status === "Resolved"
        ? "secondary"
        : "primary",
    })),
    resolutionNotes: api.resolution_notes,
    simulated: api.simulated,
  };
}
