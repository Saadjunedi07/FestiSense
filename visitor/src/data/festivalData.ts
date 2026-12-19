export type ScreenTab = 'home' | 'navigate' | 'access' | 'ai-guide';

export type RoutePreference = 'optimal' | 'accessible' | 'fastest' | 'emergency';

export interface FestivalImageAsset {
  primary: string;
  fallback: string;
  alt: string;
}

export const FESTIVAL_IMAGES: Record<
  'banner' | 'iceRink' | 'northPoleGrotto' | 'foodCourt' | 'tacticalMap',
  FestivalImageAsset
> = {
  banner: {
    primary:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuD0bYTeCzicfJNvuQbBFI2O5tRd4q-8bmP8ak76m3Zq5oAOky-75d_ref3GVF5xruBzulCvOYEPDFwh2DKK1oMf3M8PlHR_T8PgHlJ2waiMmdQxb6BaVffhw-JnX3d7pce88keVskmf1sREvFdpupKkBEkoVxTWe45fHDYjSKCJbf9G7XSLUnUQvo4sV71V-TOetHyMCQxNEQFqqr6XR3aLOn-cylrcMyz1Us1iR8w',
    fallback: '/src/assets/images/winter_festival_banner_1797492391661.jpg',
    alt: 'Grand winter wonderland festival at twilight with glowing festive lights, ice sculptures, and snow-covered pines',
  },
  iceRink: {
    primary:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBIa3ms4LP36O_1VEhjpcfQtZM62P5e1SHRtYzHh4cCaKn_nuJzuew8QX_jZzQ7xsYHeDzthfRILrH5PmgGlxZDih7vExv5waXPN5fkNcwDdVhlqfOmCjrt8W42My3fiJjz1eTYYOQ6o5kjPqCCnWbycF6NGnz7bbm73LaUZ7oQAfCbe3xjL4yXfemxaKBHZ17fxZOa5yHgepkyOzP4h0PtmyKP8CWTCMtGPXSWn4o',
    fallback: '/src/assets/images/winter_ice_rink_1797492391201.jpg',
    alt: 'Outdoor ice skating rink glowing under cool blue evening lights surrounded by festive holiday decorations',
  },
  northPoleGrotto: {
    primary:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDWGNZ0QPRfcTTh3OcrPl035sczHhRccsMRW8PoKmDAPdzxod859uS5Re_5UcqOKYZzkaYfEJIPZqNoBxgh_EKMZ-SEnsO9YajAU_rNTDxkobmEZKemESeWK21Jlo8O4h3IlaoSzHPcDMOE83aA0GA-OwKTDwQGCiU9ntdFNgNn6rnpd3rEiJOx42YreNWyxjXuJuYaDTAW19LbWRA5a0iY-nlZGs1bm2nlv5p5a_k',
    fallback: '/src/assets/images/north_pole_grotto_1797492393500.jpg',
    alt: 'Festive Santa grotto decorated with glowing fairy lights and frosted wooden architecture',
  },
  foodCourt: {
    primary:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAX4ewcTPdFX-MsCSDxjI3BEGQgSSt4UiIyo1-roG5VX3LO79VVtWm9PRj_Khm-6IYaP3JMpb43JPbwQ0T54IBh1iu4cd_OjdKsvJXJXkgWZulc9IC6ZQbvwZVpGvGFPt7p6ddBuDlJI8NXRAWHVvhXEA1-K2xcVqCOQ9Y5FPDwyXG_LAd_Fsx2UhW2NUMHW5c2zoQEb2b7OAIvt5IVzSeANPza4to3WqV7TaXckCU',
    fallback: '/src/assets/images/gingerbread_food_court_1797492393892.jpg',
    alt: 'Gourmet alpine wooden chalets illuminated by warm string lights serving winter treats',
  },
  tacticalMap: {
    primary:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDT_RX7J_BoZea-nBqP64Pi_0dPe9SnoGXpk8ZW-fnDPONsVXI3SIHUNA7PH3LRT_ItXBtg3GgKiAFb61xaZgOwjlyCB89yJ8FMR16GdKs7jTZc0zno01mQ-drY6JRXDQ7xxUJxmPWuDBWY1yDx2CGsees6kN2kkCMTa_J-E5GRz3PRKXNeahvSHwX6EFL05092khAoL_MDXvwyuGmi8U235UTv3Z6q9leCpVEQLtM',
    fallback: '/src/assets/images/tactical_festival_map_1797492392543.jpg',
    alt: 'Tactical festival grounds map rendered in nocturnal navy and cyan showing stages, pathways, and live crowd nodes',
  },
};

export interface AttractionItem {
  id: string;
  name: string;
  zone: string;
  waitMinutes: number;
  waitBadge: string;
  waitBadgeTone: 'secondary' | 'tertiary';
  description: string;
  image: FestivalImageAsset;
  crowdPercent: number;
  accessibleNote: string;
}

export const POPULAR_ATTRACTIONS: AttractionItem[] = [
  {
    id: 'ice-rink',
    name: 'Ice Rink',
    zone: 'Zone A - Central Plaza',
    waitMinutes: 15,
    waitBadge: 'Low Wait',
    waitBadgeTone: 'secondary',
    description:
      'Glide across the grand open-air winter ice rink with ambient festive soundtracks.',
    image: FESTIVAL_IMAGES.iceRink,
    crowdPercent: 58,
    accessibleNote: 'Step-free boardwalk & adaptive ice sleds available',
  },
  {
    id: 'north-pole-grotto',
    name: 'North Pole Grotto',
    zone: 'Zone B - Pine Woods',
    waitMinutes: 25,
    waitBadge: 'Moderate',
    waitBadgeTone: 'tertiary',
    description:
      'An immersive holiday experience featuring magical lights and festive family photo spots.',
    image: FESTIVAL_IMAGES.northPoleGrotto,
    crowdPercent: 74,
    accessibleNote: 'Heated ramp entry & sensory-friendly booking slots',
  },
  {
    id: 'food-court',
    name: 'Gingerbread Food Court',
    zone: 'Zone C - Culinary Lane',
    waitMinutes: 5,
    waitBadge: 'Fast Moving',
    waitBadgeTone: 'secondary',
    description:
      'Savor gourmet hot chocolates, artisan pastries, and seasonal festive street foods.',
    image: FESTIVAL_IMAGES.foodCourt,
    crowdPercent: 65,
    accessibleNote: 'Wide 2.4m aisles & lowered counter service windows',
  },
];

export const ALL_ATTRACTIONS: AttractionItem[] = [
  ...POPULAR_ATTRACTIONS,
  {
    id: 'main-stage',
    name: 'Main Amphitheater Stage',
    zone: 'Central Arena',
    waitMinutes: 12,
    waitBadge: '78% Capacity',
    waitBadgeTone: 'tertiary',
    description:
      'Headliner acoustic & light shows every hour with dedicated elevated accessible viewing decks.',
    image: FESTIVAL_IMAGES.banner,
    crowdPercent: 78,
    accessibleNote: 'Gate A & VIP Terrace elevator access',
  },
  {
    id: 'north-stage',
    name: 'North Arena — Neon Horizon',
    zone: 'North Wing',
    waitMinutes: 4,
    waitBadge: 'Low Density',
    waitBadgeTone: 'secondary',
    description:
      'Ambient electronic winter projections and live instrumental ensembles in an uncrowded arena.',
    image: FESTIVAL_IMAGES.tacticalMap,
    crowdPercent: 42,
    accessibleNote: 'Flat paved entry with hearing loop coverage',
  },
];

export interface NearbyFacility {
  id: string;
  name: string;
  subtitle: string;
  icon: string;
  tone: 'secondary' | 'tertiary';
  distanceMeters: number;
}

export const NEARBY_FACILITIES: NearbyFacility[] = [
  {
    id: 'restrooms-central',
    name: 'Accessible Restrooms',
    subtitle: 'Central Plaza · Step-free access · 80m away',
    icon: 'accessible',
    tone: 'secondary',
    distanceMeters: 80,
  },
  {
    id: 'first-aid',
    name: 'First Aid Station',
    subtitle: 'North Wing · Staffed 24/7 · 150m away',
    icon: 'medical_services',
    tone: 'tertiary',
    distanceMeters: 150,
  },
  {
    id: 'warmup-lounge',
    name: 'Warm-Up Lounge & Café',
    subtitle: 'East Pavilion · Heated seating · 200m away',
    icon: 'local_cafe',
    tone: 'secondary',
    distanceMeters: 200,
  },
];

export interface MapNode {
  id: string;
  label: string;
  category: 'stage' | 'attraction' | 'amenity' | 'congested' | 'quiet' | 'exit';
  zone: string;
  xPercent: number;
  yPercent: number;
  densityPercent: number;
  waitText: string;
  routeTitle: string;
  distanceMeters: number;
  durationMinutes: number;
  stepFree: boolean;
  steps: {
    instruction: string;
    detail: string;
    icon: string;
  }[];
}

export const MAP_NODES: MapNode[] = [
  {
    id: 'sunset-stage',
    label: 'Sunset Stage',
    category: 'stage',
    zone: 'West Pavilion',
    xPercent: 22,
    yPercent: 28,
    densityPercent: 54,
    waitText: '54% capacity · Smooth entry',
    routeTitle: 'Optimal Quiet Route',
    distanceMeters: 450,
    durationMinutes: 6,
    stepFree: true,
    steps: [
      {
        instruction: 'Turn right at Art Installation',
        detail: 'In 50 meters · Follow cyan glow path',
        icon: 'turn_right',
      },
      {
        instruction: 'Continue along Pathway C Bypass',
        detail: '220 meters · Avoids food truck bottleneck',
        icon: 'straight',
      },
      {
        instruction: 'Enter West Pavilion Plaza',
        detail: '180 meters · Step-free timber boardwalk',
        icon: 'flag',
      },
    ],
  },
  {
    id: 'main-stage',
    label: 'Main Stage',
    category: 'stage',
    zone: 'Central Arena',
    xPercent: 66,
    yPercent: 48,
    densityPercent: 78,
    waitText: '78% capacity · High energy',
    routeTitle: 'Paved Plaza & Elevator Route',
    distanceMeters: 450,
    durationMinutes: 6,
    stepFree: true,
    steps: [
      {
        instruction: 'Head east past Central Fountain',
        detail: 'In 60 meters · Wide paved promenade',
        icon: 'straight',
      },
      {
        instruction: 'Take Gate A Accessible Elevator',
        detail: '190 meters · 0 stairs · 4% ramp grade',
        icon: 'elevator',
      },
      {
        instruction: 'Arrive at Main Amphitheater Deck',
        detail: '200 meters · Reserved accessible viewing zone',
        icon: 'bolt',
      },
    ],
  },
  {
    id: 'north-stage',
    label: 'North Arena',
    category: 'stage',
    zone: 'North Wing',
    xPercent: 52,
    yPercent: 20,
    densityPercent: 42,
    waitText: '42% capacity · Neon Horizon in 15m',
    routeTitle: 'North Express Corridor',
    distanceMeters: 380,
    durationMinutes: 5,
    stepFree: true,
    steps: [
      {
        instruction: 'Walk north along Pine Walk',
        detail: 'In 40 meters · Low crowd density',
        icon: 'north',
      },
      {
        instruction: 'Turn left past First Aid Station',
        detail: '210 meters · Illuminated tactile paving',
        icon: 'turn_left',
      },
      {
        instruction: 'Arrive at North Arena',
        detail: '130 meters · Open entry',
        icon: 'music_note',
      },
    ],
  },
  {
    id: 'ice-rink',
    label: 'Ice Rink',
    category: 'attraction',
    zone: 'Zone A - Central Plaza',
    xPercent: 44,
    yPercent: 42,
    densityPercent: 58,
    waitText: '15 min wait · Low Wait',
    routeTitle: 'Central Plaza Direct',
    distanceMeters: 210,
    durationMinutes: 3,
    stepFree: true,
    steps: [
      {
        instruction: 'Proceed straight across Central Plaza',
        detail: 'In 35 meters · Follow blue snowflake beacons',
        icon: 'straight',
      },
      {
        instruction: 'Bear left at Skate Rental Chalet',
        detail: '125 meters · Heated non-slip walkway',
        icon: 'turn_left',
      },
      {
        instruction: 'Arrive at Ice Rink Boardwalk',
        detail: '50 meters · Adaptive sled desk on right',
        icon: 'ac_unit',
      },
    ],
  },
  {
    id: 'north-pole-grotto',
    label: 'North Pole Grotto',
    category: 'attraction',
    zone: 'Zone B - Pine Woods',
    xPercent: 77,
    yPercent: 26,
    densityPercent: 74,
    waitText: '25 min wait · Moderate',
    routeTitle: 'Pine Woods Scenic Trail',
    distanceMeters: 520,
    durationMinutes: 7,
    stepFree: true,
    steps: [
      {
        instruction: 'Head northeast via Lantern Arch',
        detail: 'In 80 meters · Warmed stone path',
        icon: 'turn_right',
      },
      {
        instruction: 'Pass North Garden Retreat',
        detail: '280 meters · Gentle 3% slope',
        icon: 'straight',
      },
      {
        instruction: 'Arrive at North Pole Grotto',
        detail: '160 meters · Accessible ramp on west side',
        icon: 'star',
      },
    ],
  },
  {
    id: 'food-court',
    label: 'Gingerbread Food Court',
    category: 'attraction',
    zone: 'Zone C - Culinary Lane',
    xPercent: 27,
    yPercent: 38,
    densityPercent: 89,
    waitText: '5 min wait · South junction congested',
    routeTitle: 'Culinary Lane North Entry',
    distanceMeters: 310,
    durationMinutes: 4,
    stepFree: true,
    steps: [
      {
        instruction: 'Bypass South Food Trucks congestion',
        detail: 'In 45 meters · Turn left onto Cedar Path',
        icon: 'turn_left',
      },
      {
        instruction: 'Continue along Culinary Lane North',
        detail: '185 meters · Wide 2.4m paved walkway',
        icon: 'straight',
      },
      {
        instruction: 'Arrive at Gingerbread Chalets',
        detail: '80 meters · Lowered service counters ahead',
        icon: 'restaurant',
      },
    ],
  },
  {
    id: 'restrooms-central',
    label: 'Accessible Restrooms',
    category: 'amenity',
    zone: 'Central Plaza',
    xPercent: 40,
    yPercent: 60,
    densityPercent: 28,
    waitText: '2 min wait · Step-free',
    routeTitle: 'Step-Free Restroom Link',
    distanceMeters: 80,
    durationMinutes: 1,
    stepFree: true,
    steps: [
      {
        instruction: 'Turn right beside Info Kiosk',
        detail: 'In 20 meters · Tactile floor markers',
        icon: 'turn_right',
      },
      {
        instruction: 'Arrive at Central Pavilion Restrooms',
        detail: '60 meters · Automatic doors & grab rails',
        icon: 'accessible',
      },
    ],
  },
  {
    id: 'restrooms-b',
    label: 'Restrooms B',
    category: 'amenity',
    zone: 'East Wing',
    xPercent: 72,
    yPercent: 62,
    densityPercent: 20,
    waitText: '1 min wait · Optimal',
    routeTitle: 'East Concourse Restroom Path',
    distanceMeters: 120,
    durationMinutes: 2,
    stepFree: true,
    steps: [
      {
        instruction: 'Head east toward East Concourse',
        detail: 'In 40 meters · Clear unobstructed lane',
        icon: 'turn_right',
      },
      {
        instruction: 'Arrive at Restrooms B',
        detail: '80 meters · Zero queue reported',
        icon: 'wc',
      },
    ],
  },
  {
    id: 'restrooms-north',
    label: 'Stage North Restrooms',
    category: 'amenity',
    zone: 'North Wing',
    xPercent: 58,
    yPercent: 28,
    densityPercent: 55,
    waitText: '6 min wait · Spacious turning',
    routeTitle: 'North Facility Path',
    distanceMeters: 160,
    durationMinutes: 2,
    stepFree: true,
    steps: [
      {
        instruction: 'Follow North Wing Promenade',
        detail: 'In 60 meters · Level asphalt',
        icon: 'straight',
      },
      {
        instruction: 'Arrive at Stage North Facility',
        detail: '100 meters · Emergency pull cords equipped',
        icon: 'wc',
      },
    ],
  },
  {
    id: 'first-aid',
    label: 'First Aid & Medical Tent 1',
    category: 'amenity',
    zone: 'North Wing',
    xPercent: 60,
    yPercent: 35,
    densityPercent: 15,
    waitText: 'Staffed 24/7 · Clear',
    routeTitle: 'Direct Medical Access',
    distanceMeters: 150,
    durationMinutes: 2,
    stepFree: true,
    steps: [
      {
        instruction: 'Take priority medical lane north',
        detail: 'In 50 meters · Illuminated red-cross signage',
        icon: 'straight',
      },
      {
        instruction: 'Arrive at First Aid Station',
        detail: '100 meters · Heated triage bays open',
        icon: 'medical_services',
      },
    ],
  },
  {
    id: 'warmup-lounge',
    label: 'Warm-Up Lounge & Café',
    category: 'quiet',
    zone: 'East Pavilion',
    xPercent: 78,
    yPercent: 54,
    densityPercent: 38,
    waitText: 'Heated seating · Open',
    routeTitle: 'East Pavilion Warm Corridor',
    distanceMeters: 200,
    durationMinutes: 3,
    stepFree: true,
    steps: [
      {
        instruction: 'Walk east past Central Plaza',
        detail: 'In 70 meters · Sheltered awning route',
        icon: 'turn_right',
      },
      {
        instruction: 'Arrive at Warm-Up Lounge & Café',
        detail: '130 meters · Step-free automatic entrance',
        icon: 'local_cafe',
      },
    ],
  },
  {
    id: 'water-station',
    label: 'East Plaza Water Station',
    category: 'amenity',
    zone: 'East Plaza',
    xPercent: 55,
    yPercent: 58,
    densityPercent: 18,
    waitText: '< 2 min wait · Hydration ready',
    routeTitle: 'Quick Hydration Hop',
    distanceMeters: 30,
    durationMinutes: 1,
    stepFree: true,
    steps: [
      {
        instruction: 'Turn slightly right at Plaza Kiosk',
        detail: 'In 30 meters · Refill spouts at wheelchair height',
        icon: 'water_drop',
      },
    ],
  },
  {
    id: 'north-garden-retreat',
    label: 'North Garden Retreat',
    category: 'quiet',
    zone: 'North Garden',
    xPercent: 34,
    yPercent: 18,
    densityPercent: 16,
    waitText: 'Very Quiet (38 dB)',
    routeTitle: 'Low-Sensory Garden Pathway',
    distanceMeters: 120,
    durationMinutes: 2,
    stepFree: true,
    steps: [
      {
        instruction: 'Enter shaded timber decking north',
        detail: 'In 40 meters · Acoustic dampening canopies',
        icon: 'spa',
      },
      {
        instruction: 'Arrive at North Garden Retreat',
        detail: '80 meters · Low lighting & quiet seating',
        icon: 'check_circle',
      },
    ],
  },
  {
    id: 'east-oasis-lounge',
    label: 'East Oasis Lounge',
    category: 'quiet',
    zone: 'East Pavilion',
    xPercent: 82,
    yPercent: 68,
    densityPercent: 22,
    waitText: 'Quiet (45 dB)',
    routeTitle: 'Quiet Sensory Corridor',
    distanceMeters: 250,
    durationMinutes: 4,
    stepFree: true,
    steps: [
      {
        instruction: 'Follow quiet perimeter boardwalk east',
        detail: 'In 90 meters · Avoids bass speaker zones',
        icon: 'turn_right',
      },
      {
        instruction: 'Arrive at East Oasis Lounge',
        detail: '160 meters · Weighted blankets & dim room',
        icon: 'spa',
      },
    ],
  },
  {
    id: 'emergency-exit',
    label: 'Emergency Exits (North & East)',
    category: 'exit',
    zone: 'Perimeter Gates',
    xPercent: 85,
    yPercent: 36,
    densityPercent: 10,
    waitText: 'All 4 emergency corridors clear',
    routeTitle: 'Fastest Emergency Egress',
    distanceMeters: 190,
    durationMinutes: 2,
    stepFree: true,
    steps: [
      {
        instruction: 'Proceed directly to East Concourse Gate',
        detail: 'In 60 meters · Wide 6m barrier-free lane',
        icon: 'emergency',
      },
      {
        instruction: 'Exit via Gate B Emergency Corridor',
        detail: '130 meters · Festival marshals stationed',
        icon: 'exit_to_app',
      },
    ],
  },
];

export interface AccessibleEntrance {
  id: string;
  name: string;
  statusText: string;
  statusColor: 'emerald' | 'amber';
  icon: 'check_circle' | 'info';
  pointLabel: string;
}

export const ACCESSIBLE_ENTRANCES: AccessibleEntrance[] = [
  {
    id: 'gate-a',
    name: 'Gate A - Main Entrance',
    statusText: 'Ramp: 100% Clear · Elevator: Operational',
    statusColor: 'emerald',
    icon: 'check_circle',
    pointLabel: 'Main Gate Entrance A',
  },
  {
    id: 'gate-b',
    name: 'Gate B - East Concourse',
    statusText: 'Ramp: 100% Clear · Lift: Operational',
    statusColor: 'emerald',
    icon: 'check_circle',
    pointLabel: 'Gate B - East Concourse',
  },
  {
    id: 'gate-c',
    name: 'Gate C - VIP Terrace Lift',
    statusText: 'Ramp: Moderate Slope · Wait: ~2m',
    statusColor: 'amber',
    icon: 'info',
    pointLabel: 'Gate C - VIP Terrace Lift',
  },
];
