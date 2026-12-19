export type ApiRoutePreference =
  | 'optimal'
  | 'fastest'
  | 'least_crowded'
  | 'accessibility'
  | 'family'
  | 'emergency';

export interface ApiVisitorSummary {
  crowd_status: string;
  crowd_status_detail: string;
  overall_density_pct: number;
  active_visitors: number;
  total_capacity: number;
  average_wait_minutes: number;
  open_zones_count: number;
  simulated: boolean;
  simulation_label: string;
  as_of: string;
}

export interface ApiVisitorPlace {
  id: string;
  name: string;
  category: string;
  zone_id: string | null;
  crowd_pct: number | null;
  accessibility_note: string;
  simulated: boolean;
}

export interface ApiAccessibilityFeature {
  id: string;
  name: string;
  feature_type: string;
  status: string;
  details: string;
  simulated: boolean;
}

export interface ApiVisitorNavigationRequest {
  origin_id: string;
  destination_id: string;
  preference: ApiRoutePreference;
  accessibility_mode: boolean;
  max_alternatives: number;
}

export interface ApiRouteStep {
  from_id: string;
  to_id: string;
  instruction: string;
  distance_meters: number;
  duration_minutes: number;
  accessible: boolean;
}

export interface ApiRecommendedRoute {
  route_id: string;
  preference: ApiRoutePreference;
  waypoints: string[];
  steps: ApiRouteStep[];
  total_distance_meters: number;
  estimated_duration_minutes: number;
  crowd_exposure_pct: number;
  accessibility_compliant: boolean;
  rationale: string;
  simulated: boolean;
}

export interface ApiVisitorNavigationResponse {
  origin_id: string;
  destination_id: string;
  routes: ApiRecommendedRoute[];
  simulated: boolean;
}

