export interface ApiZone {
  id: string; code: string; name: string; short_name: string; description: string;
  capacity: number; occupancy: number; flow_rate_per_min: number; dwell_time_mins: number;
  total_footfall: number; sensor_id: string; map_position: { x_pct: number; y_pct: number };
  accessibility_notes: string; density_pct: number; density_status: string;
  diversion_active: boolean; simulated: boolean; as_of: string;
}

export interface ApiPrediction {
  zone_id: string; horizon_minutes: 15 | 30; current_occupancy: number;
  predicted_occupancy: number; capacity: number; current_density_pct: number;
  predicted_density_pct: number; trend_per_minute: number; density_status: string;
  confidence: number; method: string; simulated: boolean; as_of: string;
}

export interface ApiZonePredictionSummary { zone_id: string; zone_name: string; prediction_15m: ApiPrediction; prediction_30m: ApiPrediction; }

export interface ApiIncidentTimeline { at: string; note: string; source: string; }
export interface ApiIncident {
  id: string; type: string; zone_id: string; zone_name: string; sector_detail: string;
  priority: "Critical" | "High" | "Medium" | "Low";
  status: "Active" | "In Progress" | "Dispatched" | "Resolved";
  description: string; assigned_staff: string; reported_at: string;
  timeline: ApiIncidentTimeline[]; resolution_notes: string; simulated: boolean;
}

export interface ApiDashboardAnalytics {
  total_occupancy: number; total_capacity: number; overall_density_pct: number;
  total_footfall: number; active_incidents: number; zone_status_counts: Record<string, number>;
  simulated: boolean; as_of: string;
}
export interface ApiCrowdAnalytics { density_distribution: Record<string, number>; average_density_pct: number; busiest_zone_id: string; busiest_zone_name: string; simulated: boolean; as_of: string; }
export interface ApiIncidentAnalytics { total_incidents: number; active_by_priority: Record<string, number>; status_counts: Record<string, number>; simulated: boolean; as_of: string; }

export interface ApiZoneCreate {
  code: string; name: string; short_name: string; description: string; capacity: number;
  occupancy: number; flow_rate_per_min: number; dwell_time_mins: number; total_footfall: number;
  sensor_id: string; map_position: { x_pct: number; y_pct: number }; accessibility_notes: string;
}
export interface ApiZoneUpdate {
  name?: string; short_name?: string; description?: string; capacity?: number;
  flow_rate_per_min?: number; dwell_time_mins?: number; sensor_id?: string;
  map_position?: { x_pct: number; y_pct: number }; accessibility_notes?: string;
  diversion_active?: boolean;
}
export interface ApiOccupancyRecord {
  zone_id: string; occupancy: number; capacity: number; density_pct: number;
  observed_at: string; source: string; simulated: boolean;
}
export interface ApiIncidentCreate { type: string; zone_id: string; sector_detail: string; priority: ApiIncident["priority"]; description: string; assigned_staff: string; }
export interface ApiIncidentUpdate { status?: ApiIncident["status"]; priority?: ApiIncident["priority"]; assigned_staff?: string; resolution_notes?: string; }

export interface ApiRouteStep { from_id: string; to_id: string; instruction: string; distance_meters: number; duration_minutes: number; accessible: boolean; }
export interface ApiRecommendedRoute { route_id: string; preference: string; waypoints: string[]; steps: ApiRouteStep[]; total_distance_meters: number; estimated_duration_minutes: number; crowd_exposure_pct: number; accessibility_compliant: boolean; rationale: string; simulated: boolean; }
export interface ApiRouteResponse { origin_id: string; destination_id: string; routes: ApiRecommendedRoute[]; simulated: boolean; }
