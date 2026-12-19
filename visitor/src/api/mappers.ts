import type { RoutePreference } from '../data/festivalData';
import type {
  ApiAccessibilityFeature,
  ApiRecommendedRoute,
  ApiRoutePreference,
  ApiRouteStep,
  ApiVisitorNavigationResponse,
  ApiVisitorPlace,
  ApiVisitorSummary,
} from './types';

export interface VisitorSummary {
  crowdStatus: string;
  crowdStatusDetail: string;
  overallDensityPct: number;
  activeVisitors: number;
  totalCapacity: number;
  averageWaitMinutes: number;
  openZonesCount: number;
  simulated: boolean;
  simulationLabel: string;
  asOf: string;
}

export interface VisitorPlace {
  id: string;
  name: string;
  category: string;
  zoneId: string | null;
  crowdPct: number | null;
  accessibilityNote: string;
  simulated: boolean;
}

export interface AccessibilityFeature {
  id: string;
  name: string;
  featureType: string;
  status: string;
  details: string;
  simulated: boolean;
}

export interface VisitorRouteStep {
  fromId: string;
  toId: string;
  instruction: string;
  distanceMeters: number;
  durationMinutes: number;
  accessible: boolean;
}

export interface VisitorRecommendedRoute {
  routeId: string;
  preference: ApiRoutePreference;
  waypoints: string[];
  steps: VisitorRouteStep[];
  totalDistanceMeters: number;
  estimatedDurationMinutes: number;
  crowdExposurePct: number;
  accessibilityCompliant: boolean;
  rationale: string;
  simulated: boolean;
}

export interface VisitorNavigationResult {
  originId: string;
  destinationId: string;
  routes: VisitorRecommendedRoute[];
  simulated: boolean;
}

export function mapVisitorPreference(
  preference: RoutePreference,
  accessibilityMode: boolean
): ApiRoutePreference {
  if (preference === 'accessible') {
    return 'accessibility';
  }
  if (accessibilityMode && preference === 'optimal') {
    return 'accessibility';
  }
  return preference;
}

export function toVisitorSummary(api: ApiVisitorSummary): VisitorSummary {
  return {
    crowdStatus: api.crowd_status,
    crowdStatusDetail: api.crowd_status_detail,
    overallDensityPct: api.overall_density_pct,
    activeVisitors: api.active_visitors,
    totalCapacity: api.total_capacity,
    averageWaitMinutes: api.average_wait_minutes,
    openZonesCount: api.open_zones_count,
    simulated: api.simulated,
    simulationLabel: api.simulation_label,
    asOf: api.as_of,
  };
}

export function toVisitorPlace(api: ApiVisitorPlace): VisitorPlace {
  return {
    id: api.id,
    name: api.name,
    category: api.category,
    zoneId: api.zone_id,
    crowdPct: api.crowd_pct,
    accessibilityNote: api.accessibility_note,
    simulated: api.simulated,
  };
}

export function toAccessibilityFeature(api: ApiAccessibilityFeature): AccessibilityFeature {
  return {
    id: api.id,
    name: api.name,
    featureType: api.feature_type,
    status: api.status,
    details: api.details,
    simulated: api.simulated,
  };
}

function toRouteStep(api: ApiRouteStep): VisitorRouteStep {
  return {
    fromId: api.from_id,
    toId: api.to_id,
    instruction: api.instruction,
    distanceMeters: api.distance_meters,
    durationMinutes: api.duration_minutes,
    accessible: api.accessible,
  };
}

export function toRecommendedRoute(api: ApiRecommendedRoute): VisitorRecommendedRoute {
  return {
    routeId: api.route_id,
    preference: api.preference,
    waypoints: api.waypoints,
    steps: api.steps.map(toRouteStep),
    totalDistanceMeters: api.total_distance_meters,
    estimatedDurationMinutes: api.estimated_duration_minutes,
    crowdExposurePct: api.crowd_exposure_pct,
    accessibilityCompliant: api.accessibility_compliant,
    rationale: api.rationale,
    simulated: api.simulated,
  };
}

export function toVisitorNavigationResult(
  api: ApiVisitorNavigationResponse
): VisitorNavigationResult {
  return {
    originId: api.origin_id,
    destinationId: api.destination_id,
    routes: api.routes.map(toRecommendedRoute),
    simulated: api.simulated,
  };
}

