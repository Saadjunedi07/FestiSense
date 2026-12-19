import {
  AgentSession,
  FestivalSettings,
  FestivalZone,
  Incident,
  NotificationItem,
  OperatorMember,
  RouteOption,
} from "../types/festisense";

export const ASSETS = {
  logo: "/festisense-logo.png",
  heatmapOverview: "/src/assets/images/festival_heatmap_overview_1797488791091.jpg",
  tacticalMap: "/src/assets/images/festival_tactical_map_1797488791719.jpg",
  avatarVance: "/src/assets/images/operator_avatar_vance_1797488791950.jpg",
  avatarMiller: "/src/assets/images/operator_avatar_miller_1797488792003.jpg",
  avatarChen: "/src/assets/images/operator_avatar_chen_1797488791804.jpg",
} as const;

export const INITIAL_ZONES: FestivalZone[] = [
  {
    id: "zone-main-entrance",
    code: "MP-01",
    name: "Main Entrance Gate",
    shortName: "Main Entrance",
    description: "Primary turnstile plaza, ticket scanners, and North Pole shuttle drop-off.",
    occupancy: 4550,
    capacity: 5000,
    predicted15mPct: 93,
    predicted30mPct: 95,
    flowRatePerMin: 64,
    dwellTimeMins: 18,
    totalFootfall: 10850,
    sensorId: "Sensor MP-01 (Gate A)",
    aiRecommendation: "Open auxiliary Gate B and divert shuttle arrivals from Gate A immediately.",
    aiActionLabel: "Divert Gate B",
    mapPosition: { xPct: 18, yPct: 24 },
  },
  {
    id: "zone-food-court",
    code: "FC-04",
    name: "Gingerbread Food Court",
    shortName: "Food Court",
    description: "Dining kiosks, cocoa stalls, and central seating pavilions.",
    occupancy: 2900,
    capacity: 2500,
    predicted15mPct: 120,
    predicted30mPct: 124,
    flowRatePerMin: 85,
    dwellTimeMins: 42,
    totalFootfall: 14250,
    sensorId: "Sensor FC-04 (Vendor Row 4)",
    aiRecommendation: "Divert incoming pedestrian flow from Snowflake Alley to North Gate B immediately to alleviate overcrowding.",
    aiActionLabel: "Re-route Queues",
    mapPosition: { xPct: 68, yPct: 48 },
  },
  {
    id: "zone-christmas-market",
    code: "CM-02",
    name: "Christmas Market Plaza",
    shortName: "Christmas Market",
    description: "Craft vendor stalls, artisan goods, and illuminated promenade.",
    occupancy: 3100,
    capacity: 4500,
    predicted15mPct: 71,
    predicted30mPct: 74,
    flowRatePerMin: 28,
    dwellTimeMins: 35,
    totalFootfall: 7400,
    sensorId: "Sensor CM-02 (Market East)",
    aiRecommendation: "Maintain current directional signage; monitor spillover from Food Court.",
    aiActionLabel: "Monitoring",
    mapPosition: { xPct: 32, yPct: 50 },
  },
  {
    id: "zone-ice-rink",
    code: "IR-03",
    name: "Aurora Ice Skating Rink",
    shortName: "Ice Skating Area",
    description: "Central open-air skating arena and main concert amphitheater.",
    occupancy: 4800,
    capacity: 5000,
    predicted15mPct: 97,
    predicted30mPct: 98,
    flowRatePerMin: 42,
    dwellTimeMins: 58,
    totalFootfall: 12100,
    sensorId: "Sensor IR-03 (Rink Perimeter)",
    aiRecommendation: "Enable staggered 15-minute skate session boarding to cap perimeter density under 95%.",
    aiActionLabel: "Cap Entry",
    mapPosition: { xPct: 26, yPct: 78 },
  },
  {
    id: "zone-family-wonderland",
    code: "FW-05",
    name: "Family Wonderland Zone",
    shortName: "Family Zone",
    description: "Santa's Grotto, children's carousel, North Pole workshop, and warm-up lodges.",
    occupancy: 950,
    capacity: 2000,
    predicted15mPct: 50,
    predicted30mPct: 52,
    flowRatePerMin: 14,
    dwellTimeMins: 65,
    totalFootfall: 3650,
    sensorId: "Sensor FW-05 (South Pavilion)",
    aiRecommendation: "Optimal spare capacity available; ideal overflow destination for family groups.",
    aiActionLabel: "Normal",
    mapPosition: { xPct: 76, yPct: 78 },
  },
];

export const INITIAL_INCIDENTS: Incident[] = [
  {
    id: "INC-103",
    type: "Crowd congestion",
    zone: "Main Entrance",
    sectorDetail: "Main Entrance (Sector North-Alpha)",
    priority: "Critical",
    reportedTime: "14:10 EST",
    status: "Active",
    assignedStaff: "Lead Ops S. Vance",
    description:
      "Severe crowd congestion bottleneck reported near the Main Entrance turnstiles due to delayed ticket scanners and heavy influx of evening visitors. Slow flow rate endangering queue safety.",
    aiRecommendation:
      "Reroute incoming attendees via North-East auxiliary gates. Dispatch Lead Ops S. Vance to manual override turnstiles and activate loudspeaker broadcast message #4.",
    timeline: [
      { time: "14:10 EST", note: "Incident automatically flagged by crowd telemetry threshold alert.", tone: "error" },
      { time: "14:12 EST", note: "Lead Ops S. Vance dispatched to location with backup unit.", tone: "primary" },
      { time: "14:18 EST", note: "Auxiliary gates opened; flow rate stabilizing slowly.", tone: "warning" },
    ],
    resolutionNotes: "",
  },
  {
    id: "INC-104",
    type: "Blocked pathway",
    zone: "Food Court",
    sectorDetail: "Gingerbread Food Court (Vendor Row 4)",
    priority: "High",
    reportedTime: "14:22 EST",
    status: "In Progress",
    assignedStaff: "Officer J. Miller",
    description:
      "Queue congestion near vendor row 4 causing bottleneck spillover onto the main north-south pedestrian corridor at 116% zone capacity.",
    aiRecommendation:
      "Deploy stanchion barriers to split beverage pickup from order queues and route through-traffic via Scenic Pine Alley.",
    timeline: [
      { time: "14:22 EST", note: "Edge camera vector detected corridor width drop below 2.2m.", tone: "error" },
      { time: "14:25 EST", note: "Officer J. Miller en route with portable crowd dividers.", tone: "primary" },
    ],
    resolutionNotes: "",
  },
  {
    id: "INC-102",
    type: "Medical assistance request",
    zone: "Family Zone",
    sectorDetail: "Family Wonderland Zone (Pavilion B)",
    priority: "High",
    reportedTime: "13:55 EST",
    status: "Dispatched",
    assignedStaff: "Medic Team Alpha",
    description:
      "Guest experiencing mild hypothermia symptoms near outdoor carousel queue. First-aid escort requested to heated medical tent.",
    aiRecommendation:
      "Clear emergency lane along South Service Path and notify Warm-Up Lodge reception.",
    timeline: [
      { time: "13:55 EST", note: "Radio call received from Pavilion B steward.", tone: "warning" },
      { time: "13:57 EST", note: "Medic Team Alpha dispatched with thermal kit.", tone: "secondary" },
    ],
    resolutionNotes: "",
  },
  {
    id: "INC-101",
    type: "Temporary facility closure",
    zone: "Christmas Market",
    sectorDetail: "Christmas Market Plaza (North Arch)",
    priority: "Medium",
    reportedTime: "12:30 EST",
    status: "Resolved",
    assignedStaff: "Tech Team B",
    description:
      "Power distribution relay tripped along artisanal lighting row 2; temporary walkway detour established while breaker was reset.",
    aiRecommendation:
      "Verify balanced electrical load across heater kiosks before reopening east arch.",
    timeline: [
      { time: "12:30 EST", note: "Circuit fault reported by stall coordinator.", tone: "warning" },
      { time: "12:48 EST", note: "Tech Team B restored load balance and cleared detour.", tone: "secondary" },
    ],
    resolutionNotes: "Load balanced and lighting arch verified nominal.",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "NOTIF-01",
    title: "Main Entrance reached 91% occupancy",
    summary:
      "Telemetry sensor ZONE-A1 reports surge in ingress rate exceeding historical baselines by 24%. Immediate crowd diversion protocol recommended.",
    detailedDescription:
      "Sensors detect rapid queuing escalation due to simultaneous arrival of tour shuttles. Current flow is 1,450 pph against a safe threshold of 1,600 pph. Activating route diversions will balance venue distribution.",
    category: "Crowd Alerts",
    severity: "High",
    timestamp: "2m ago",
    sourceTelemetry: "NODE-ZONE-A1",
    affectedZone: "North Pole Zone - Gate A",
    suggestedMitigation:
      "Deploy digital signage reroute and dispatch 2 crowd control officers to Gate B queue line.",
    read: false,
    linkedAction: "diversion",
  },
  {
    id: "NOTIF-02",
    title: "Food Court congestion predicted within 15 minutes",
    summary:
      "Predictive analytics engine forecasts peak queue times at North Food Plaza following main stage interval. Recommend opening secondary vendor lanes.",
    detailedDescription:
      "Current capacity sits at 116% (2,900 / 2,500). Optical flow telemetry indicates additional 340 visitors moving toward Gingerbread Food Court from the Ice Skating Rink exit.",
    category: "AI Recommendations",
    severity: "Medium",
    timestamp: "8m ago",
    sourceTelemetry: "PREDICT-FC-04",
    affectedZone: "Gingerbread Food Court",
    suggestedMitigation:
      "Open overflow cocoa kiosks along East Market and broadcast Scenic Pine Alley detour.",
    read: false,
    linkedAction: "routes",
  },
  {
    id: "NOTIF-03",
    title: "New blocked pathway incident reported",
    summary:
      "Operator manual flag at Sector C-West corridor due to temporary maintenance equipment obstruction. Security team dispatched.",
    detailedDescription:
      "Incident INC-104 logged by floor patrol. Pathway width reduced by 45% near vendor row 4. Officer J. Miller assigned for active crowd marshaling.",
    category: "Incident Alerts",
    severity: "High",
    timestamp: "25m ago",
    sourceTelemetry: "INC-104-DISPATCH",
    affectedZone: "Food Court - Sector C-West",
    suggestedMitigation:
      "Maintain active monitoring and divert strollers/accessibility traffic through Central Concourse.",
    read: true,
    linkedAction: "incidents",
  },
  {
    id: "NOTIF-04",
    title: "Alternative entrance recommendation generated",
    summary:
      "AI agent suggests rerouting express pass holders through Gate B to balance regional throughput efficiency by 18%.",
    detailedDescription:
      "Gate B currently operates at 34% scanner utilization while Gate A queue wait time exceeds 22 minutes. Redirecting shuttle wave 4 reduces peak compression.",
    category: "AI Recommendations",
    severity: "Info",
    timestamp: "42m ago",
    sourceTelemetry: "AGENT-OPT-09",
    affectedZone: "Main Entrance / Gate B",
    suggestedMitigation:
      "Update mobile festival map pins and Gate A digital overhead boards.",
    read: true,
    linkedAction: "routes",
  },
  {
    id: "NOTIF-05",
    title: "Incident INC-101 successfully resolved",
    summary:
      "Queue clearance at Christmas Market Plaza verified via perimeter telemetry. Normal pedestrian flow restored.",
    detailedDescription:
      "Tech Team B completed breaker load balancing at 12:48 EST. All pathways reopened and footfall velocity returned to 1.3 m/s.",
    category: "System Updates",
    severity: "Success",
    timestamp: "1h ago",
    sourceTelemetry: "SYS-CORE-SYNC",
    affectedZone: "Christmas Market Plaza",
    suggestedMitigation: "No further operator action required.",
    read: true,
    linkedAction: "incidents",
  },
];

export const ROUTE_OPTIONS: RouteOption[] = [
  {
    id: "route-a",
    tag: "OPTION A · OPTIMIZED SPEED",
    name: "Express Northern Loop",
    estMinutes: 12,
    distanceMeters: 850,
    congestedZonesCount: 0,
    crowdExposureLabel: "Low (18%)",
    crowdExposurePct: 18,
    accessibilityNote: "Ramp access included · Zero stair obstacles",
    recommendedFor: ["fastest", "family"],
    rationale:
      "Route A bypasses the Gingerbread Food Court bottleneck currently experiencing 116% capacity surge, saving an estimated 4 minutes of queue time while guaranteeing uninterrupted pedestrian flow.",
    svgPath: "M 95 75 Q 240 45 430 140 T 595 275",
    strokeColor: "#2563eb",
  },
  {
    id: "route-b",
    tag: "OPTION B · LOW DENSITY",
    name: "Scenic Pine Alley Path",
    estMinutes: 16,
    distanceMeters: 1120,
    congestedZonesCount: 0,
    crowdExposureLabel: "Minimal (5%)",
    crowdExposurePct: 5,
    accessibilityNote: "Wide 4.5m heated gravel promenade · Quiet lighting",
    recommendedFor: ["least_crowded", "family"],
    rationale:
      "Scenic Pine Alley skirts the outer North Pole perimeter with minimal pedestrian cross-traffic, keeping crowd density below 15% for strollers and sensory-sensitive guests.",
    svgPath: "M 95 85 Q 160 260 360 295 T 595 280",
    strokeColor: "#4cd7f6",
  },
  {
    id: "route-c",
    tag: "OPTION C · FULLY ACCESSIBLE",
    name: "Central Concourse Wide-Lane",
    estMinutes: 19,
    distanceMeters: 950,
    congestedZonesCount: 1,
    crowdExposureLabel: "Moderate (48%)",
    crowdExposurePct: 48,
    accessibilityNote: "Step-free ADA corridor · Tactile heated pavers",
    recommendedFor: ["accessibility"],
    rationale:
      "Central Concourse Wide-Lane offers zero-grade heated pavement and direct elevator access to viewing platforms, though it passes adjacent to Christmas Market Plaza.",
    svgPath: "M 95 80 C 220 155, 390 190, 595 275",
    strokeColor: "#7bd0ff",
  },
];

export const INITIAL_OPERATORS: OperatorMember[] = [
  {
    id: "op-1",
    name: "S. Vance",
    role: "Lead Ops Commander",
    sector: "North Pole Zone (All)",
    status: "Active Now",
    avatar: ASSETS.avatarVance,
  },
  {
    id: "op-2",
    name: "J. Miller",
    role: "Security Lead",
    sector: "Ice Rink & Main Stage",
    status: "Active Now",
    avatar: ASSETS.avatarMiller,
  },
  {
    id: "op-3",
    name: "Dr. A. Chen",
    role: "AI & Telemetry Specialist",
    sector: "Command Center Core",
    status: "Off Duty",
    avatar: ASSETS.avatarChen,
  },
];

export const INITIAL_SETTINGS: FestivalSettings = {
  eventName: "Winter Wonderland Festival",
  eventZoneTitle: "Winter Wonderland Festival - North Pole Zone",
  eventDate: "2024-12-24",
  openingTime: "10:00",
  closingTime: "23:00",
  totalVenueCapacity: 65000,
  warningThreshold: 75,
  criticalThreshold: 90,
  channels: {
    smsBroadcast: true,
    emailDispatch: true,
    webhookIntegration: true,
    auditoryAlarm: false,
  },
  predictionInterval: "15m",
  autonomousMode: true,
  recommendationCategories: {
    crowdDiversion: true,
    routeOptimization: true,
    emergencyEvacuation: true,
  },
};

export const INITIAL_AGENT_SESSIONS: AgentSession[] = [
  {
    id: "sess-morning",
    title: "Morning Crowd Influx Analysis",
    subtitle: "Analyzing edge telemetry metrics for main gates...",
    timeLabel: "09:42 AM",
    active: true,
    messages: [
      {
        id: "m-1",
        role: "user",
        content: "The main entrance is becoming crowded. What should we do?",
        timestamp: "18:24 EST",
      },
      {
        id: "m-2",
        role: "assistant",
        content:
          "Local Demo Mode — Sample Organizer data only; these figures are not live telemetry. The supplied snapshot lists Main Entrance occupancy at 91% and a 95% projection in 30 minutes. Gate B and the West perimeter corridor appear as sample diversion options for a supervisor to verify.",
        timestamp: "18:24 EST",
        telemetrySources: [
          { label: "Stream", value: "Edge Telemetry Vector" },
          { label: "Source", value: "Sensor MP-01 (Gate A)" },
        ],
        toolsUsed: [
          "query_telemetry_vector",
          "predict_occupancy_15m",
          "evaluate_gate_capacity",
        ],
        localDemoMode: true,
        recommendedAction: {
          title: "Deploy Preventative Gate B Diversion",
          targetZone: "Main Entrance Gate",
          confidence: 98.4,
          summary: "Redirect incoming visitors from Gate A to Gate B auxiliary scanners.",
        },
      },
    ],
  },
  {
    id: "sess-food-court",
    title: "Gingerbread Food Court Surge #104",
    subtitle: "Resolved: Rerouted 450 pax/min",
    timeLabel: "Yesterday",
    messages: [
      {
        id: "m-fc-1",
        role: "user",
        content: "Summarize mitigation options for Food Court row 4.",
        timestamp: "Yesterday",
      },
      {
        id: "m-fc-2",
        role: "assistant",
        content:
          "Local Demo Mode — This historical example uses sample data, not verified live telemetry. It illustrates a reported 116% Food Court capacity and a possible queue-splitting response; confirm all conditions onsite.",
        timestamp: "Yesterday",
        telemetrySources: [
          { label: "Stream", value: "Optical Flow FC-04" },
          { label: "Incident", value: "INC-104" },
        ],
        toolsUsed: ["query_telemetry_vector", "simulate_corridor_relief"],
        localDemoMode: true,
      },
    ],
  },
  {
    id: "sess-ice-rink",
    title: "Ice Rink Capacity Optimization",
    subtitle: "Max capacity threshold adjusted",
    timeLabel: "2 days ago",
    messages: [
      {
        id: "m-ir-1",
        role: "user",
        content: "Evaluate staggered boarding impact on Aurora Ice Rink.",
        timestamp: "2 days ago",
      },
      {
        id: "m-ir-2",
        role: "assistant",
        content:
          "Local Demo Mode — This is an illustrative planning example, not a live forecast. It describes how staggered 15-minute boarding waves could help manage rink occupancy; verify current conditions before acting.",
        timestamp: "2 days ago",
        toolsUsed: ["predict_occupancy_15m"],
        localDemoMode: true,
      },
    ],
  },
];
