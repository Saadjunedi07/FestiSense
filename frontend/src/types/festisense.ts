export type NavPageId =
  | "overview"
  | "map"
  | "prediction"
  | "routes"
  | "agent"
  | "incidents"
  | "analytics"
  | "notifications"
  | "settings";

export type ZoneStatus = "Optimal" | "Moderate" | "Warning" | "Overload";

export interface FestivalZone {
  id: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  occupancy: number;
  capacity: number;
  predicted15mPct: number;
  predicted30mPct: number;
  flowRatePerMin: number;
  dwellTimeMins: number;
  totalFootfall: number;
  sensorId: string;
  accessibilityNotes?: string;
  densityPct?: number;
  densityStatus?: ZoneStatus;
  diversionActive?: boolean;
  simulated?: boolean;
  asOf?: string;
  aiRecommendation: string;
  aiActionLabel: string;
  mapPosition: {
    xPct: number;
    yPct: number;
  };
}

export interface OccupancyHistorySample {
  zoneId: string;
  occupancy: number;
  capacity: number;
  densityPct: number;
  observedAt: string;
  source: string;
  simulated: boolean;
}

export interface ZonePredictionHorizon {
  zoneId: string;
  horizonMinutes: 15 | 30;
  currentOccupancy: number;
  predictedOccupancy: number;
  capacity: number;
  currentDensityPct: number;
  predictedDensityPct: number;
  trendPerMinute: number;
  densityStatus: ZoneStatus;
  confidence: number;
  method: string;
  simulated: boolean;
  asOf: string;
}

export interface ZonePredictionSummary {
  zoneId: string;
  zoneName: string;
  prediction15m: ZonePredictionHorizon;
  prediction30m: ZonePredictionHorizon;
}

export interface DashboardAnalytics {
  totalOccupancy: number;
  totalCapacity: number;
  overallDensityPct: number;
  totalFootfall: number;
  activeIncidents: number;
  zoneStatusCounts: Record<string, number>;
  simulated: boolean;
  asOf: string;
}

export interface CrowdAnalytics {
  densityDistribution: Record<string, number>;
  averageDensityPct: number;
  busiestZoneId: string;
  busiestZoneName: string;
  simulated: boolean;
  asOf: string;
}

export interface IncidentAnalytics {
  totalIncidents: number;
  activeByPriority: Record<string, number>;
  statusCounts: Record<string, number>;
  simulated: boolean;
  asOf: string;
}

export type IncidentPriority = "Critical" | "High" | "Medium" | "Low";
export type IncidentStatus = "Active" | "In Progress" | "Dispatched" | "Resolved";

export interface IncidentTimelineItem {
  time: string;
  note: string;
  tone: "error" | "primary" | "warning" | "secondary";
}

export interface Incident {
  id: string;
  type: string;
  zoneId?: string;
  zone: string;
  sectorDetail: string;
  priority: IncidentPriority;
  reportedTime: string;
  status: IncidentStatus;
  assignedStaff: string;
  description: string;
  aiRecommendation: string;
  timeline: IncidentTimelineItem[];
  resolutionNotes: string;
  simulated?: boolean;
}

export type NotificationCategory =
  | "Crowd Alerts"
  | "Incident Alerts"
  | "System Updates"
  | "AI Recommendations";

export type NotificationSeverity = "High" | "Medium" | "Info" | "Success";

export interface NotificationItem {
  id: string;
  title: string;
  summary: string;
  detailedDescription: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  timestamp: string;
  sourceTelemetry: string;
  affectedZone: string;
  suggestedMitigation: string;
  read: boolean;
  dismissed?: boolean;
  linkedAction?: "diversion" | "incidents" | "routes";
}

export type RoutePreference = "fastest" | "least_crowded" | "accessibility" | "family";

export interface RouteOption {
  id: string;
  tag: string;
  name: string;
  estMinutes: number;
  distanceMeters: number;
  congestedZonesCount: number;
  crowdExposureLabel: string;
  crowdExposurePct: number;
  accessibilityNote: string;
  recommendedFor: RoutePreference[];
  rationale: string;
  svgPath: string;
  strokeColor: string;
}

export interface AgentActionPlan {
  title: string;
  targetZone: string;
  confidence: number;
  summary: string;
  approved?: boolean;
  dismissed?: boolean;
  error?: string;
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  telemetrySources?: { label: string; value: string }[];
  toolsUsed?: string[];
  recommendedAction?: AgentActionPlan;
  error?: string;
  localDemoMode?: boolean;
}

export interface AgentSession {
  id: string;
  title: string;
  subtitle: string;
  timeLabel: string;
  active?: boolean;
  messages: AgentMessage[];
}

export interface OperatorMember {
  id: string;
  name: string;
  role: string;
  sector: string;
  status: "Active Now" | "Off Duty";
  avatar: string;
}

export interface FestivalSettings {
  eventName: string;
  eventZoneTitle: string;
  eventDate: string;
  openingTime: string;
  closingTime: string;
  totalVenueCapacity: number;
  warningThreshold: number;
  criticalThreshold: number;
  channels: {
    smsBroadcast: boolean;
    emailDispatch: boolean;
    webhookIntegration: boolean;
    auditoryAlarm: boolean;
  };
  predictionInterval: "5m" | "15m" | "30m";
  autonomousMode: boolean;
  recommendationCategories: {
    crowdDiversion: boolean;
    routeOptimization: boolean;
    emergencyEvacuation: boolean;
  };
}

export interface ToastMessage {
  id: string;
  title: string;
  detail?: string;
  tone: "info" | "success" | "warning" | "error";
}
