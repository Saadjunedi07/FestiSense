import type { AgentRequestBody, IncidentSnapshot, ZoneSnapshot } from "./serverApp";

interface LocalDemoResponse {
  reply: string;
  telemetrySources: { label: string; value: string }[];
  toolsUsed: string[];
  localDemoMode: true;
}

function getZoneRate(zone: ZoneSnapshot): number | undefined {
  if (Number.isFinite(zone.ratePct)) {
    return zone.ratePct;
  }
  if (zone.capacity > 0 && Number.isFinite(zone.occupancy)) {
    return Math.round((zone.occupancy / zone.capacity) * 100);
  }
  return undefined;
}

function formatZoneSnapshot(zone: ZoneSnapshot): string {
  const ratePct = getZoneRate(zone);
  const rate = ratePct === undefined ? "rate unavailable" : `${ratePct}%`;
  const prediction = Number.isFinite(zone.predictedPct)
    ? `; supplied prediction ${zone.predictedPct}%`
    : "";
  return `${zone.occupancy}/${zone.capacity} occupancy (${rate})${prediction}; status ${zone.status}`;
}

function summarizeIncidents(incidents: IncidentSnapshot[]): string {
  if (incidents.length === 0) {
    return "No incident records were included in the supplied snapshot.";
  }
  return incidents
    .map((incident) => `${incident.id}: ${incident.priority} ${incident.type} at ${incident.zone} (${incident.status})`)
    .join("; ");
}

export function createOrganizerLocalDemoResponse(body: AgentRequestBody): LocalDemoResponse {
  const context = body.context;
  const zones = (context?.zones ?? []).filter(
    (zone) =>
      Number.isFinite(zone.occupancy) &&
      Number.isFinite(zone.capacity) &&
      zone.capacity >= 0
  );
  const incidents = (context?.incidents ?? []).filter(
    (incident) => incident.status.toLowerCase() !== "resolved"
  );
  const rankedZones = [...zones].sort(
    (left, right) => (getZoneRate(right) ?? -1) - (getZoneRate(left) ?? -1)
  );
  const sourceNotice =
    context?.simulated === true
      ? "The supplied Organizer snapshot is marked simulated by the app."
      : "The supplied Organizer snapshot is not independently verified as live.";
  const introduction = `Local Demo Mode — Gemini is unavailable. ${sourceNotice} This answer uses only the request data; it is not live or independently verified telemetry.`;
  const message = body.message?.toLowerCase() ?? "";

  let summary: string;
  if (/incident|dispatch|staff|priority/.test(message)) {
    summary = `Incident snapshot: ${summarizeIncidents(incidents)}`;
  } else if (/crowd|overcrowd|density|capacity|predict|zone|busy|congest/.test(message)) {
    const busiest = rankedZones[0];
    summary = busiest
      ? `Highest supplied occupancy is ${busiest.name}: ${formatZoneSnapshot(busiest)}.`
      : "No zone occupancy or prediction data was included in this request.";
    if (rankedZones.length > 1) {
      summary += ` Other supplied zones: ${rankedZones
        .slice(1, 4)
        .map((zone) => `${zone.name} (${formatZoneSnapshot(zone)})`)
        .join("; ")}.`;
    }
    summary += ` Incident records: ${summarizeIncidents(incidents)}`;
  } else {
    summary = `The request includes ${zones.length} zone snapshot(s) and ${incidents.length} unresolved incident record(s).`;
    if (rankedZones.length > 0) {
      summary += ` Highest supplied occupancy: ${rankedZones[0].name} (${formatZoneSnapshot(rankedZones[0])}).`;
    }
    summary += ` Incident records: ${summarizeIncidents(incidents)}`;
  }

  const telemetrySources = rankedZones.slice(0, 2).map((zone) => ({
    label: `Request snapshot · ${zone.name}`,
    value: formatZoneSnapshot(zone),
  }));
  for (const incident of incidents.slice(0, Math.max(0, 2 - telemetrySources.length))) {
    telemetrySources.push({
      label: `Request incident · ${incident.id}`,
      value: `${incident.priority} · ${incident.type} · ${incident.zone} · ${incident.status}`,
    });
  }

  return {
    reply: `${introduction} ${summary} No live action has been executed.`,
    telemetrySources,
    toolsUsed: ["local_demo_snapshot_summary"],
    localDemoMode: true,
  };
}
