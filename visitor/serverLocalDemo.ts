import {
  ACCESSIBLE_ENTRANCES,
  ALL_ATTRACTIONS,
  MAP_NODES,
  NEARBY_FACILITIES,
} from "./src/data/festivalData";
import type { MapNode } from "./src/data/festivalData";

export interface VisitorLocalDemoResponse {
  reply: string;
  localDemoMode: true;
  quickReplies: string[];
  recommendedRoute?: {
    title: string;
    destinationId: string;
    destinationName: string;
    densityLabel: string;
    distanceMeters: number;
    durationMinutes: number;
    routeMode: "optimal" | "accessible" | "fastest";
  };
}

const demoDisclaimer =
  "Local Demo Mode — Gemini is unavailable. The bundled Visitor data below is illustrative and does not represent live venue conditions.";

function findMentionedNode(message: string): MapNode | undefined {
  const lowered = message.toLowerCase();
  const facilityGroups: Array<{ match: RegExp; ids: string[] }> = [
    { match: /restroom|toilet|bathroom/, ids: ["restrooms-central", "restrooms-b", "restrooms-north"] },
    { match: /food|restaurant|meal|eat/, ids: ["food-court"] },
    { match: /first aid|medical|medic/, ids: ["first-aid"] },
    { match: /water|drink|refill/, ids: ["water-station"] },
    { match: /warm.?up|cafe|café|heated seating/, ids: ["warmup-lounge"] },
    { match: /quiet|sensory|calm/, ids: ["north-garden-retreat", "east-oasis-lounge"] },
    { match: /emergency|exit|evacuat/, ids: ["emergency-exit"] },
  ];

  for (const group of facilityGroups) {
    if (group.match.test(lowered)) {
      return MAP_NODES.find((node) => group.ids.includes(node.id));
    }
  }

  return MAP_NODES.find((node) => {
    const label = node.label.toLowerCase();
    const attraction = ALL_ATTRACTIONS.find((item) => item.id === node.id);
    return (
      lowered.includes(label) ||
      lowered.includes(node.id.replace(/-/g, " ")) ||
      (attraction !== undefined && lowered.includes(attraction.name.toLowerCase()))
    );
  });
}

function toRecommendedRoute(
  node: MapNode,
  accessible: boolean
): NonNullable<VisitorLocalDemoResponse["recommendedRoute"]> {
  return {
    title: node.routeTitle,
    destinationId: node.id,
    destinationName: node.label,
    densityLabel: `Bundled demo map: ${node.densityPercent}% (not live)`,
    distanceMeters: node.distanceMeters,
    durationMinutes: node.durationMinutes,
    routeMode: accessible ? "accessible" : "optimal",
  };
}

export function createVisitorLocalDemoResponse(
  message: string,
  accessibilityMode = false
): VisitorLocalDemoResponse {
  const lowered = message.toLowerCase();
  const accessible =
    accessibilityMode || /accessib|wheelchair|step.?free|mobility|elevator|lift/.test(lowered);
  const crowdQuestion = /crowd|density|busy|wait|queue|bottleneck|congest/.test(lowered);
  const safetyQuestion = /safety|safe|emergency|exit|first aid|medical|danger/.test(lowered);
  const medicalQuestion = /first aid|medical|medic/.test(lowered);
  const routeQuestion = /route|navigate|direction|path|way to|get to/.test(lowered);
  const node = findMentionedNode(lowered);
  let answer: string;
  let quickReplies = ["Find restrooms", "Find first aid", "Show step-free options"];

  if (safetyQuestion) {
    const firstAid = MAP_NODES.find((item) => item.id === "first-aid");
    const exit = MAP_NODES.find((item) => item.id === "emergency-exit");
    if (medicalQuestion) {
      answer =
        `The bundled demo map lists ${firstAid?.label ?? "a First Aid station"} in ${firstAid?.zone ?? "the North Wing"}; its sample route is ${firstAid?.distanceMeters ?? "listed"}m. ` +
        "This is not a live availability update. For urgent help, contact onsite festival staff.";
      quickReplies = ["Show emergency exit demo-map details", "Find accessible restrooms"];
    } else {
      answer =
        `The bundled demo map lists ${exit?.label ?? "emergency exits"} near ${exit?.zone ?? "the perimeter gates"}; the sample route is ${exit?.distanceMeters ?? "listed"}m. ` +
        "Exit locations and conditions are not verified live. For an immediate safety concern, follow onsite instructions and contact festival staff.";
      quickReplies = ["Find the First Aid Station", "Show emergency exit demo-map details"];
    }
  } else if (accessible) {
    const entrances = ACCESSIBLE_ENTRANCES.map(
      (entrance) => `${entrance.name}: ${entrance.statusText}`
    ).join("; ");
    const stepFreeNodes = MAP_NODES.filter((item) => item.stepFree)
      .slice(0, 5)
      .map((item) => item.label)
      .join(", ");
    const accessibleRestrooms = MAP_NODES.filter(
      (item) => item.id.startsWith("restrooms-") && item.stepFree
    )
      .map((item) => item.label)
      .join(", ");
    answer = `Bundled accessibility demo data lists these entrances: ${entrances}. Step-free destinations include ${stepFreeNodes}; accessible restrooms include ${accessibleRestrooms}. Confirm access conditions with onsite staff.`;
    quickReplies = ["Step-free route to the Ice Rink", "Find accessible restrooms"];
  } else if (crowdQuestion) {
    const leastDense = [...MAP_NODES]
      .filter((item) => item.category !== "exit")
      .sort((left, right) => left.densityPercent - right.densityPercent)
      .slice(0, 3)
      .map((item) => `${item.label} (${item.densityPercent}% in bundled demo data)`)
      .join(", ");
    answer = `The bundled demo map's lower listed density values are: ${leastDense}. These are static illustrative values, not live crowd readings or forecasts.`;
    quickReplies = ["Find a quiet space", "Show demo map information"];
  } else if (node && (routeQuestion || /where|find|location|nearest/.test(lowered))) {
    const steps = node.steps.map((step) => step.instruction).join("; ");
    answer = `${node.label} is listed in ${node.zone} in the bundled demo map. Sample route: ${steps}. Distance and crowd details are illustrative, not live.`;
    quickReplies = ["Show step-free options", "Find nearby facilities"];
  } else {
    const foodCourt = MAP_NODES.find((item) => item.id === "food-court");
    const firstAid = MAP_NODES.find((item) => item.id === "first-aid");
    const restrooms = NEARBY_FACILITIES.find((facility) => facility.id === "restrooms-central");
    const exit = MAP_NODES.find((item) => item.id === "emergency-exit");
    const accessibleEntrances = ACCESSIBLE_ENTRANCES.map((entrance) => entrance.name).join(", ");
    const attractions = ALL_ATTRACTIONS.map((attraction) => attraction.name).join(", ");
    answer = `Bundled demo data lists food at ${foodCourt?.label ?? "the Food Court"}, medical help at ${firstAid?.label ?? "First Aid"}, and ${restrooms?.name ?? "restrooms"}. Accessibility entrances: ${accessibleEntrances}. Emergency exits: ${exit?.label ?? "perimeter gates"}. Attractions include ${attractions}. These are static listings, not live status.`;
  }

  return {
    reply: `${demoDisclaimer} ${answer}`,
    localDemoMode: true,
    quickReplies,
    ...(node && (routeQuestion || accessible) ? { recommendedRoute: toRecommendedRoute(node, accessible) } : {}),
  };
}
