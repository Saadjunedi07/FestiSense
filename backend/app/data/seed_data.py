from datetime import datetime, timedelta, timezone

from app.models.domain import Incident, OccupancySample, RouteEdge, Zone

SIMULATION_AS_OF = datetime(2026, 12, 17, 14, 30, tzinfo=timezone.utc)


def seed_zones() -> list[Zone]:
    return [
        Zone("zone-main-entrance", "MP-01", "Main Entrance Gate", "Main Entrance", "Primary ticketing and shuttle arrival plaza.", 5000, 4550, 64, 18, 10850, "Sensor MP-01 (Gate A)", 18, 24, "Step-free Gate A ramp and elevator access."),
        Zone("zone-food-court", "FC-04", "Gingerbread Food Court", "Food Court", "Dining kiosks, cocoa stalls, and central seating.", 2500, 2900, 85, 42, 14250, "Sensor FC-04 (Vendor Row 4)", 68, 48, "Wide aisles and lowered counter service."),
        Zone("zone-christmas-market", "CM-02", "Christmas Market Plaza", "Christmas Market", "Craft vendors and illuminated promenade.", 4500, 3100, 28, 35, 7400, "Sensor CM-02 (Market East)", 32, 50, "Paved promenade with curb cuts."),
        Zone("zone-ice-rink", "IR-03", "Aurora Ice Skating Rink", "Ice Rink", "Outdoor rink and adaptive skating area.", 3500, 2050, 18, 32, 8650, "Sensor IR-03 (Rink Entry)", 48, 68, "Step-free boardwalk and adaptive ice sleds."),
        Zone("zone-family", "FZ-05", "Family Wonderland", "Family Zone", "Family pavilion, carousel, and warming space.", 3000, 1450, 12, 26, 5600, "Sensor FZ-05 (Pavilion B)", 78, 72, "Family restrooms and step-free paths."),
        Zone("zone-north-arena", "NA-06", "North Arena", "North Arena", "Low-density performance arena and quiet exit route.", 4200, 1760, 10, 24, 4900, "Sensor NA-06 (North Wing)", 52, 20, "Flat paved entry and hearing loop."),
    ]


def seed_occupancy_history(zones: list[Zone]) -> dict[str, list[OccupancySample]]:
    patterns = {
        "zone-main-entrance": [-260, -170, -95, -35, 0],
        "zone-food-court": [-520, -350, -190, -70, 0],
        "zone-christmas-market": [-180, -120, -80, -30, 0],
        "zone-ice-rink": [-160, -105, -60, -25, 0],
        "zone-family": [-90, -60, -35, -15, 0],
        "zone-north-arena": [-100, -65, -35, -12, 0],
    }
    result: dict[str, list[OccupancySample]] = {}
    for zone in zones:
        result[zone.id] = [
            OccupancySample(
                occupancy=max(0, zone.occupancy + delta),
                observed_at=SIMULATION_AS_OF - timedelta(minutes=15 * (4 - index)),
            )
            for index, delta in enumerate(patterns[zone.id])
        ]
    return result


def seed_incidents() -> list[Incident]:
    return [
        Incident("INC-103", "Crowd congestion", "zone-food-court", "Vendor Row 4", "Critical", "In Progress", "Queue congestion spilling into the pedestrian corridor.", "Officer J. Miller", SIMULATION_AS_OF - timedelta(minutes=8), [{"at": SIMULATION_AS_OF - timedelta(minutes=8), "note": "Simulated edge camera congestion alert created.", "source": "simulated-sensor"}]),
        Incident("INC-102", "Medical assistance request", "zone-family", "Family Pavilion B", "High", "Dispatched", "Visitor reported mild hypothermia symptoms near the carousel queue.", "Medic Team Alpha", SIMULATION_AS_OF - timedelta(minutes=35), [{"at": SIMULATION_AS_OF - timedelta(minutes=35), "note": "Simulated radio request received.", "source": "simulated-radio"}]),
        Incident("INC-101", "Temporary facility closure", "zone-christmas-market", "North Arch", "Medium", "Resolved", "Lighting row relay reset completed.", "Tech Team B", SIMULATION_AS_OF - timedelta(minutes=120), [{"at": SIMULATION_AS_OF - timedelta(minutes=120), "note": "Simulated circuit issue reported.", "source": "simulated-sensor"}], "Load balanced and walkway reopened."),
    ]


def seed_places() -> list[dict]:
    return [
        {"id": "ice-rink", "name": "Ice Rink", "category": "attraction", "zone_id": "zone-ice-rink", "accessibility_note": "Step-free boardwalk and adaptive ice sleds."},
        {"id": "north-pole-grotto", "name": "North Pole Grotto", "category": "attraction", "zone_id": "zone-christmas-market", "accessibility_note": "Heated ramp entry and sensory-friendly booking slots."},
        {"id": "food-court", "name": "Gingerbread Food Court", "category": "dining", "zone_id": "zone-food-court", "accessibility_note": "Wide aisles and lowered counters."},
        {"id": "main-stage", "name": "Main Amphitheater Stage", "category": "stage", "zone_id": "zone-christmas-market", "accessibility_note": "Gate A elevator and accessible viewing deck."},
        {"id": "north-stage", "name": "North Arena", "category": "stage", "zone_id": "zone-north-arena", "accessibility_note": "Flat paved entry and hearing loop."},
        {"id": "sunset-stage", "name": "Sunset Stage", "category": "stage", "zone_id": "zone-christmas-market", "accessibility_note": "Step-free timber boardwalk entry."},
        {"id": "restrooms-central", "name": "Accessible Restrooms", "category": "amenity", "zone_id": "zone-christmas-market", "accessibility_note": "Automatic doors, grab rails, and adult changing table."},
        {"id": "restrooms-b", "name": "Restrooms B", "category": "amenity", "zone_id": "zone-christmas-market", "accessibility_note": "Step-free restroom access."},
        {"id": "restrooms-north", "name": "North Facility Restrooms", "category": "amenity", "zone_id": "zone-north-arena", "accessibility_note": "Spacious turning radius and step-free access."},
        {"id": "first-aid", "name": "Medical Tent 1", "category": "amenity", "zone_id": "zone-family", "accessibility_note": "Step-free emergency access."},
        {"id": "warmup-lounge", "name": "Warm-Up Lounge", "category": "amenity", "zone_id": "zone-family", "accessibility_note": "Heated seating with step-free entry."},
        {"id": "water-station", "name": "East Plaza Water Station", "category": "amenity", "zone_id": "zone-christmas-market", "accessibility_note": "Level access hydration station."},
        {"id": "north-garden-retreat", "name": "North Garden Retreat", "category": "quiet-zone", "zone_id": "zone-north-arena", "accessibility_note": "Low-sensory, step-free quiet space."},
        {"id": "east-oasis-lounge", "name": "East Oasis Lounge", "category": "quiet-zone", "zone_id": "zone-family", "accessibility_note": "Sensory breakout room with step-free entry."},
        {"id": "emergency-exit", "name": "North Gate Emergency Exit", "category": "exit", "zone_id": "zone-north-arena", "accessibility_note": "Barrier-free emergency egress route."},
    ]


def seed_accessibility_features() -> list[dict]:
    return [
        {"id": "gate-a", "name": "Gate A Main Entrance", "feature_type": "entrance", "status": "operational", "details": "Ramp clear; elevator operational."},
        {"id": "gate-b", "name": "Gate B East Concourse", "feature_type": "entrance", "status": "operational", "details": "Ramp clear; lift operational."},
        {"id": "gate-c", "name": "Gate C VIP Terrace Lift", "feature_type": "entrance", "status": "operational", "details": "Moderate slope ramp; VIP terrace lift operational (~2m wait)."},
        {"id": "central-restrooms", "name": "Central Accessible Restrooms", "feature_type": "facility", "status": "operational", "details": "Automatic doors, grab rails, adult changing table."},
        {"id": "north-garden", "name": "North Garden Retreat", "feature_type": "quiet-zone", "status": "available", "details": "Low-sensory space with acoustic dampening."},
    ]


def seed_route_edges() -> list[RouteEdge]:
    return [
        RouteEdge("zone-main-entrance", "zone-christmas-market", 210, 3.0, True, "Follow the paved Market Promenade.", "zone-main-entrance"),
        RouteEdge("zone-main-entrance", "zone-food-court", 260, 4.0, True, "Use the accessible Cocoa Walk.", "zone-main-entrance"),
        RouteEdge("zone-christmas-market", "zone-ice-rink", 180, 3.0, True, "Continue along the step-free rink boardwalk.", "zone-christmas-market"),
        RouteEdge("zone-christmas-market", "main-stage", 150, 2.5, True, "Take the Gate A accessible elevator route.", "zone-christmas-market"),
        RouteEdge("zone-christmas-market", "restrooms-central", 80, 1.5, True, "Continue to Central Accessible Restrooms.", "zone-christmas-market"),
        RouteEdge("zone-food-court", "main-stage", 220, 3.5, True, "Use the east paved bypass around vendor queues.", "zone-food-court"),
        RouteEdge("zone-food-court", "zone-family", 240, 4.0, False, "Take the seasonal market shortcut.", "zone-food-court"),
        RouteEdge("zone-ice-rink", "zone-family", 200, 3.0, True, "Follow the family boardwalk.", "zone-ice-rink"),
        RouteEdge("zone-family", "first-aid", 110, 2.0, True, "Follow emergency lane markings to Medical Tent 1.", "zone-family"),
        RouteEdge("zone-family", "zone-north-arena", 250, 4.0, True, "Continue via the north accessible corridor.", "zone-family"),
        RouteEdge("zone-north-arena", "north-stage", 90, 1.5, True, "Enter North Arena through the flat paved entrance.", "zone-north-arena"),
        RouteEdge("zone-ice-rink", "ice-rink", 20, 0.3, True, "Enter the step-free ice rink boardwalk.", "zone-ice-rink"),
        RouteEdge("zone-food-court", "food-court", 20, 0.3, True, "Enter the food court through the wide accessible aisle.", "zone-food-court"),
        RouteEdge("zone-christmas-market", "north-pole-grotto", 190, 3.0, True, "Follow the ramped Pine Woods approach to the Grotto.", "zone-christmas-market"),
        RouteEdge("zone-christmas-market", "sunset-stage", 230, 3.5, True, "Use Pathway C's step-free timber boardwalk.", "zone-christmas-market"),
        RouteEdge("zone-christmas-market", "restrooms-b", 125, 2.0, True, "Continue along the level East Concourse to Restrooms B.", "zone-christmas-market"),
        RouteEdge("zone-christmas-market", "water-station", 70, 1.0, True, "Follow the level plaza route to the water station.", "zone-christmas-market"),
        RouteEdge("zone-family", "warmup-lounge", 140, 2.5, True, "Follow the heated, step-free pavilion corridor.", "zone-family"),
        RouteEdge("zone-family", "east-oasis-lounge", 180, 3.0, True, "Follow the accessible sensory-lounge wayfinding.", "zone-family"),
        RouteEdge("zone-north-arena", "restrooms-north", 95, 1.5, True, "Continue on the flat north concourse to restrooms.", "zone-north-arena"),
        RouteEdge("zone-north-arena", "north-garden-retreat", 120, 2.0, True, "Follow quiet-zone wayfinding to North Garden Retreat.", "zone-north-arena"),
        RouteEdge("zone-north-arena", "emergency-exit", 145, 2.0, True, "Follow barrier-free emergency exit signage to North Gate.", "zone-north-arena"),
        RouteEdge("gate-a", "zone-main-entrance", 40, 0.8, True, "Enter via the Gate A step-free ramp and elevator into Main Entrance Gate.", "zone-main-entrance"),
        RouteEdge("gate-a", "zone-christmas-market", 230, 3.5, True, "Follow the illuminated paved promenade from Gate A to Christmas Market Plaza.", "zone-main-entrance"),
        RouteEdge("gate-b", "zone-christmas-market", 160, 2.5, True, "Enter from Gate B East Concourse onto the level Market Promenade.", "zone-christmas-market"),
        RouteEdge("gate-b", "zone-family", 150, 2.5, True, "Follow the step-free East Concourse path to Family Wonderland.", "zone-family"),
        RouteEdge("gate-b", "restrooms-b", 65, 1.0, True, "Continue along the East Concourse directly to Restrooms B.", "zone-christmas-market"),
        RouteEdge("gate-c", "main-stage", 110, 2.0, True, "Take the Gate C VIP Terrace Lift to the Main Amphitheater viewing deck.", "zone-christmas-market"),
        RouteEdge("gate-c", "zone-ice-rink", 170, 2.8, True, "Follow the accessible terrace ramp toward Aurora Ice Skating Rink.", "zone-ice-rink"),
    ]
