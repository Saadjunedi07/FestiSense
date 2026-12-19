import { apiFetch } from "./client";
import type {
  ApiCrowdAnalytics,
  ApiDashboardAnalytics,
  ApiIncident,
  ApiIncidentAnalytics,
  ApiIncidentCreate,
  ApiIncidentUpdate,
  ApiOccupancyRecord,
  ApiPrediction,
  ApiRouteResponse,
  ApiZone,
  ApiZoneCreate,
  ApiZonePredictionSummary,
  ApiZoneUpdate,
} from "./types";

const json = (method: "POST" | "PATCH", body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const organizerApi = {
  listZones: (signal?: AbortSignal) => apiFetch<ApiZone[]>("/zones", { signal }),
  getZone: (zoneId: string, signal?: AbortSignal) =>
    apiFetch<ApiZone>(`/zones/${encodeURIComponent(zoneId)}`, { signal }),
  listPredictions: (signal?: AbortSignal) =>
    apiFetch<ApiZonePredictionSummary[]>("/predictions", { signal }),
  zonePrediction: (zoneId: string, minutes: 15 | 30, signal?: AbortSignal) =>
    apiFetch<ApiPrediction>(`/zones/${encodeURIComponent(zoneId)}/predictions?minutes=${minutes}`, {
      signal,
    }),
  createZone: (payload: ApiZoneCreate) => apiFetch<ApiZone>("/zones", json("POST", payload)),
  updateZone: (zoneId: string, payload: ApiZoneUpdate) =>
    apiFetch<ApiZone>(`/zones/${encodeURIComponent(zoneId)}`, json("PATCH", payload)),
  recordOccupancy: (
    zoneId: string,
    occupancy: number,
    observedAt?: string,
    source = "organizer-simulated-update"
  ) =>
    apiFetch<ApiOccupancyRecord>(
      `/zones/${encodeURIComponent(zoneId)}/occupancy`,
      json("POST", { occupancy, ...(observedAt ? { observed_at: observedAt } : {}), source })
    ),
  occupancyHistory: (zoneId: string, signal?: AbortSignal) =>
    apiFetch<ApiOccupancyRecord[]>(`/zones/${encodeURIComponent(zoneId)}/occupancy/history`, {
      signal,
    }),
  listIncidents: (signal?: AbortSignal) => apiFetch<ApiIncident[]>("/incidents", { signal }),
  createIncident: (payload: ApiIncidentCreate) =>
    apiFetch<ApiIncident>("/incidents", json("POST", payload)),
  updateIncident: (incidentId: string, payload: ApiIncidentUpdate) =>
    apiFetch<ApiIncident>(`/incidents/${encodeURIComponent(incidentId)}`, json("PATCH", payload)),
  addIncidentTimeline: (incidentId: string, note: string) =>
    apiFetch<ApiIncident>(
      `/incidents/${encodeURIComponent(incidentId)}/timeline`,
      json("POST", { note, source: "organizer" })
    ),
  recommendRoute: (
    payload: {
      origin_id: string;
      destination_id: string;
      preference: string;
      accessibility_required: boolean;
      max_alternatives: number;
    },
    signal?: AbortSignal
  ) => apiFetch<ApiRouteResponse>("/routes/recommendations", { ...json("POST", payload), signal }),
  dashboardAnalytics: (signal?: AbortSignal) =>
    apiFetch<ApiDashboardAnalytics>("/analytics/dashboard", { signal }),
  crowdAnalytics: (signal?: AbortSignal) =>
    apiFetch<ApiCrowdAnalytics>("/analytics/crowd", { signal }),
  incidentAnalytics: (signal?: AbortSignal) =>
    apiFetch<ApiIncidentAnalytics>("/analytics/incidents", { signal }),
};
