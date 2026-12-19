import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { organizerApi } from "../api/organizerApi";
import {
  toCrowdAnalytics,
  toDashboardAnalytics,
  toFestivalZone,
  toIncident,
  toIncidentAnalytics,
  toOccupancyHistorySample,
  toZonePredictionHorizon,
  toZonePredictionSummary,
} from "../api/mappers";
import type { ApiZoneUpdate } from "../api/types";
import {
  INITIAL_AGENT_SESSIONS,
  INITIAL_INCIDENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OPERATORS,
  INITIAL_SETTINGS,
  INITIAL_ZONES,
} from "../data/initialState";
import {
  AgentSession,
  CrowdAnalytics,
  DashboardAnalytics,
  FestivalSettings,
  FestivalZone,
  Incident,
  IncidentAnalytics,
  IncidentPriority,
  IncidentStatus,
  NavPageId,
  NotificationItem,
  OccupancyHistorySample,
  OperatorMember,
  ToastMessage,
  ZonePredictionHorizon,
  ZonePredictionSummary,
  ZoneStatus,
} from "../types/festisense";

interface FestiSenseContextValue {
  activePage: NavPageId;
  setActivePage: (page: NavPageId) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  zones: FestivalZone[];
  selectedZoneId: string;
  setSelectedZoneId: (id: string) => void;
  getZoneStatus: (zone: FestivalZone) => ZoneStatus;
  deployZoneDiversion: (zoneId: string, customLabel?: string, active?: boolean) => Promise<boolean>;
  toggleZoneDiversion: (zoneId: string, customLabel?: string) => Promise<void>;
  addZone: (
    zone: Omit<FestivalZone, "id" | "predicted15mPct" | "predicted30mPct"> & {
      predicted15mPct?: number;
      predicted30mPct?: number;
    }
  ) => Promise<void>;
  updateZone: (zoneId: string, payload: ApiZoneUpdate) => Promise<void>;
  updateZoneCapacity: (zoneId: string, newCapacity: number) => Promise<void>;
  recordZoneOccupancy: (zoneId: string, occupancy: number) => Promise<void>;
  occupancyHistoryByZone: Record<string, OccupancyHistorySample[]>;
  fetchZoneOccupancyHistory: (zoneId: string, signal?: AbortSignal) => Promise<OccupancyHistorySample[]>;
  predictionsByZone: Record<string, ZonePredictionSummary>;
  fetchZonePrediction: (
    zoneId: string,
    minutes: 15 | 30,
    signal?: AbortSignal
  ) => Promise<ZonePredictionHorizon | null>;
  incidents: Incident[];
  selectedIncidentId: string;
  setSelectedIncidentId: (id: string) => void;
  createIncident: (payload: {
    type: string;
    zone: string;
    priority: IncidentPriority;
    description: string;
    assignedStaff: string;
  }) => Promise<void>;
  updateIncidentStatus: (id: string, status: IncidentStatus, note?: string) => Promise<void>;
  assignIncidentStaff: (id: string, staff: string) => Promise<void>;
  updateIncidentPriority: (id: string, priority: IncidentPriority) => Promise<void>;
  escalateIncident: (id: string) => Promise<void>;
  saveIncidentNote: (id: string, note: string) => Promise<void>;
  addIncidentTimelineNote: (id: string, note: string) => Promise<void>;
  notifications: NotificationItem[];
  selectedNotificationId: string;
  setSelectedNotificationId: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  unreadCount: number;
  settings: FestivalSettings;
  draftSettings: FestivalSettings;
  setDraftSettings: React.Dispatch<React.SetStateAction<FestivalSettings>>;
  saveSettings: () => void;
  discardSettings: () => void;
  hasUnsavedSettings: boolean;
  operators: OperatorMember[];
  inviteOperator: (name: string, role: string, sector: string) => void;
  toggleOperatorStatus: (id: string) => void;
  agentSessions: AgentSession[];
  setAgentSessions: React.Dispatch<React.SetStateAction<AgentSession[]>>;
  activeSessionId: string;
  setActiveSessionId: (id: string) => void;
  createNewAgentSession: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  lastSyncLabel: string;
  hasHydrated: boolean;
  apiStatus: "idle" | "loading" | "refreshing" | "error";
  apiError: string | null;
  dashboardAnalytics: DashboardAnalytics | null;
  crowdAnalytics: CrowdAnalytics | null;
  incidentAnalytics: IncidentAnalytics | null;
  isSimulatedData: boolean;
  refreshOrganizerData: () => Promise<void>;
  triggerManualSync: () => Promise<void>;
}

const FestiSenseContext = createContext<FestiSenseContextValue | null>(null);

const STORAGE_KEY = "festisense_command_state_v1";

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function FestiSenseProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<NavPageId>("overview");
  const [globalSearch, setGlobalSearch] = useState("");
  const [zones, setZones] = useState<FestivalZone[]>(INITIAL_ZONES);
  const [selectedZoneId, setSelectedZoneId] = useState<string>("zone-food-court");
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>("INC-103");
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadStored("notifications", INITIAL_NOTIFICATIONS)
  );
  const [selectedNotificationId, setSelectedNotificationId] = useState<string>("NOTIF-01");
  const [settings, setSettings] = useState<FestivalSettings>(() => loadStored("settings", INITIAL_SETTINGS));
  const [draftSettings, setDraftSettings] = useState<FestivalSettings>(() =>
    loadStored("settings", INITIAL_SETTINGS)
  );
  const [operators, setOperators] = useState<OperatorMember[]>(() => loadStored("operators", INITIAL_OPERATORS));
  const [agentSessions, setAgentSessions] = useState<AgentSession[]>(() =>
    loadStored("agent_sessions", INITIAL_AGENT_SESSIONS)
  );
  const [activeSessionId, setActiveSessionId] = useState<string>("sess-morning");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>("Pending initial sync");
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const hasHydratedRef = useRef<boolean>(false);
  const [apiStatus, setApiStatus] = useState<"idle" | "loading" | "refreshing" | "error">("loading");
  const [apiError, setApiError] = useState<string | null>(null);
  const [dashboardAnalytics, setDashboardAnalytics] = useState<DashboardAnalytics | null>(null);
  const [crowdAnalytics, setCrowdAnalytics] = useState<CrowdAnalytics | null>(null);
  const [incidentAnalytics, setIncidentAnalytics] = useState<IncidentAnalytics | null>(null);
  const [predictionsByZone, setPredictionsByZone] = useState<Record<string, ZonePredictionSummary>>({});
  const [occupancyHistoryByZone, setOccupancyHistoryByZone] = useState<
    Record<string, OccupancyHistorySample[]>
  >({});
  const [backendZoneStatuses, setBackendZoneStatuses] = useState<Record<string, ZoneStatus>>({});

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_notifications`, JSON.stringify(notifications));
      localStorage.setItem(`${STORAGE_KEY}_settings`, JSON.stringify(settings));
      localStorage.setItem(`${STORAGE_KEY}_operators`, JSON.stringify(operators));
      localStorage.setItem(`${STORAGE_KEY}_agent_sessions`, JSON.stringify(agentSessions));
    } catch {
      // Ignore storage quota errors
    }
  }, [notifications, settings, operators, agentSessions]);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshAnalyticsAndPredictions = useCallback(async (signal?: AbortSignal) => {
    const [predictions, dashboard, crowd, incidentSummary] = await Promise.all([
      organizerApi.listPredictions(signal),
      organizerApi.dashboardAnalytics(signal),
      organizerApi.crowdAnalytics(signal),
      organizerApi.incidentAnalytics(signal),
    ]);
    if (signal?.aborted) return;
    const mappedPredictions = Object.fromEntries(
      predictions.map((entry) => [entry.zone_id, toZonePredictionSummary(entry)])
    );
    setPredictionsByZone(mappedPredictions);
    setDashboardAnalytics(toDashboardAnalytics(dashboard));
    setCrowdAnalytics(toCrowdAnalytics(crowd));
    setIncidentAnalytics(toIncidentAnalytics(incidentSummary));
    return { mappedPredictions, dashboard };
  }, []);

  const refreshOrganizerData = useCallback(
    async (announce = false, signal?: AbortSignal) => {
      setApiStatus(hasHydratedRef.current ? "refreshing" : "loading");
      setApiError(null);
      try {
        const [apiZones, predictions, apiIncidents, dashboard, crowd, incidentSummary] =
          await Promise.all([
            organizerApi.listZones(signal),
            organizerApi.listPredictions(signal),
            organizerApi.listIncidents(signal),
            organizerApi.dashboardAnalytics(signal),
            organizerApi.crowdAnalytics(signal),
            organizerApi.incidentAnalytics(signal),
          ]);
        if (signal?.aborted) return;
        try {
          localStorage.removeItem(`${STORAGE_KEY}_zones`);
          localStorage.removeItem(`${STORAGE_KEY}_incidents`);
        } catch {
          // Ignore storage cleanup errors
        }
        const mappedPredictions = Object.fromEntries(
          predictions.map((entry) => [entry.zone_id, toZonePredictionSummary(entry)])
        );
        const mappedZones = apiZones.map((zone) => {
          const pred = mappedPredictions[zone.id];
          return toFestivalZone(zone, pred?.prediction15m, pred?.prediction30m);
        });
        const mappedIncidents = apiIncidents.map(toIncident);

        setZones(mappedZones);
        setSelectedZoneId((prev) =>
          mappedZones.some((z) => z.id === prev) ? prev : mappedZones[0]?.id ?? prev
        );
        setBackendZoneStatuses(
          Object.fromEntries(
            apiZones.map((zone) => [zone.id, (zone.density_status as ZoneStatus) || "Optimal"])
          )
        );
        setPredictionsByZone(mappedPredictions);
        setIncidents(mappedIncidents);
        setSelectedIncidentId((prev) =>
          mappedIncidents.some((inc) => inc.id === prev) ? prev : mappedIncidents[0]?.id ?? prev
        );
        setDashboardAnalytics(toDashboardAnalytics(dashboard));
        setCrowdAnalytics(toCrowdAnalytics(crowd));
        setIncidentAnalytics(toIncidentAnalytics(incidentSummary));
        hasHydratedRef.current = true;
        setHasHydrated(true);
        setLastSyncLabel(
          `Synced ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} (Sim ${new Date(
            dashboard.as_of
          ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC)`
        );
        setApiStatus("idle");
        if (announce) {
          pushToast({
            title: "Telemetry Synchronized",
            detail: "Simulated shared API data refreshed.",
            tone: "success",
          });
        }
      } catch (error) {
        if (signal?.aborted) return;
        const detail =
          error instanceof Error ? error.message : "Unable to refresh shared festival data.";
        setApiError(detail);
        setApiStatus("error");
        if (announce) {
          pushToast({ title: "Telemetry Sync Failed", detail, tone: "error" });
        }
      }
    },
    [pushToast]
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshOrganizerData(false, controller.signal);
    return () => controller.abort();
  }, [refreshOrganizerData]);

  const fetchZoneOccupancyHistory = useCallback(
    async (zoneId: string, signal?: AbortSignal): Promise<OccupancyHistorySample[]> => {
      try {
        const records = await organizerApi.occupancyHistory(zoneId, signal);
        if (signal?.aborted) return [];
        const mapped = records.map(toOccupancyHistorySample);
        setOccupancyHistoryByZone((prev) => ({ ...prev, [zoneId]: mapped }));
        return mapped;
      } catch (error) {
        if (signal?.aborted) return [];
        const detail =
          error instanceof Error ? error.message : "Unable to load occupancy history.";
        setApiError(detail);
        pushToast({ title: "Occupancy History Failed", detail, tone: "error" });
        return [];
      }
    },
    [pushToast]
  );

  const fetchZonePrediction = useCallback(
    async (
      zoneId: string,
      minutes: 15 | 30,
      signal?: AbortSignal
    ): Promise<ZonePredictionHorizon | null> => {
      try {
        const apiPred = await organizerApi.zonePrediction(zoneId, minutes, signal);
        if (signal?.aborted) return null;
        const mapped = toZonePredictionHorizon(apiPred);
        setPredictionsByZone((prev) => {
          const existing = prev[zoneId];
          if (!existing) return prev;
          return {
            ...prev,
            [zoneId]: {
              ...existing,
              ...(minutes === 15 ? { prediction15m: mapped } : { prediction30m: mapped }),
            },
          };
        });
        return mapped;
      } catch (error) {
        if (signal?.aborted) return null;
        const detail = error instanceof Error ? error.message : "Unable to load crowd prediction.";
        setApiError(detail);
        pushToast({ title: "Prediction Fetch Failed", detail, tone: "error" });
        return null;
      }
    },
    [pushToast]
  );

  const getZoneStatus = (zone: FestivalZone): ZoneStatus => {
    if (backendZoneStatuses[zone.id]) return backendZoneStatuses[zone.id];
    const pct = Math.round((zone.occupancy / Math.max(1, zone.capacity)) * 100);
    if (pct >= 100 || pct >= settings.criticalThreshold + 10) return "Overload";
    if (pct >= settings.criticalThreshold) return "Warning";
    if (pct >= settings.warningThreshold - 10) return "Moderate";
    return "Optimal";
  };

  const deployZoneDiversion = async (
    zoneId: string,
    customLabel?: string,
    active = true
  ): Promise<boolean> => {
    const target = zones.find((z) => z.id === zoneId) ?? zones[0];
    if (!target) return false;

    try {
      const updated = await organizerApi.updateZone(target.id, { diversion_active: active });
      const pred = predictionsByZone[target.id];
      setZones((prev) =>
        prev.map((z) =>
          z.id === target.id
            ? toFestivalZone(updated, pred?.prediction15m, pred?.prediction30m)
            : z
        )
      );
      setBackendZoneStatuses((prev) => ({
        ...prev,
        [target.id]: (updated.density_status as ZoneStatus) || "Optimal",
      }));
      await refreshAnalyticsAndPredictions();

      const newNotif: NotificationItem = {
        id: `NOTIF-${Date.now().toString().slice(-4)}`,
        title: active
          ? `Route diversion deployed for ${target.shortName}`
          : `Route diversion deactivated for ${target.shortName}`,
        summary:
          customLabel ||
          (active
            ? `Automated pedestrian rerouting and auxiliary gate balancing active for ${target.name}.`
            : `Standard pedestrian routing restored for ${target.name}.`),
        detailedDescription: `Operator ${active ? "activated" : "deactivated"} crowd relief protocol on ${target.name} (${target.sensorId}).`,
        category: "System Updates",
        severity: active ? "Success" : "Info",
        timestamp: "Just now",
        sourceTelemetry: target.sensorId,
        affectedZone: target.name,
        suggestedMitigation: active
          ? "Monitor flow stabilization over the next 10 minutes."
          : "Resume nominal sector monitoring.",
        read: false,
        linkedAction: "routes",
      };
      setNotifications((prev) => [newNotif, ...prev]);
      pushToast({
        title: active
          ? `Diversion Deployed: ${target.shortName}`
          : `Diversion Deactivated: ${target.shortName}`,
        detail:
          customLabel ||
          (active
            ? "Pedestrian signage & auxiliary gate rerouting persisted."
            : "Normal zone routing restored."),
        tone: active ? "success" : "info",
      });
      return true;
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "Unable to update zone diversion status.";
      setApiError(detail);
      pushToast({ title: "Diversion Update Failed", detail, tone: "error" });
      return false;
    }
  };

  const toggleZoneDiversion = async (zoneId: string, customLabel?: string) => {
    const target = zones.find((z) => z.id === zoneId);
    if (!target) return;
    await deployZoneDiversion(zoneId, customLabel, !target.diversionActive);
  };

  const addZone = async (
    zoneData: Omit<FestivalZone, "id" | "predicted15mPct" | "predicted30mPct"> & {
      predicted15mPct?: number;
      predicted30mPct?: number;
    }
  ) => {
    try {
      const created = await organizerApi.createZone({
        code: zoneData.code,
        name: zoneData.name,
        short_name: zoneData.shortName,
        description: zoneData.description,
        capacity: zoneData.capacity,
        occupancy: zoneData.occupancy,
        flow_rate_per_min: zoneData.flowRatePerMin,
        dwell_time_mins: zoneData.dwellTimeMins,
        total_footfall: zoneData.totalFootfall,
        sensor_id: zoneData.sensorId,
        map_position: { x_pct: zoneData.mapPosition.xPct, y_pct: zoneData.mapPosition.yPct },
        accessibility_notes: zoneData.accessibilityNotes ?? "",
      });
      setZones((prev) => [...prev, toFestivalZone(created)]);
      setBackendZoneStatuses((prev) => ({
        ...prev,
        [created.id]: created.density_status as ZoneStatus,
      }));
      await refreshAnalyticsAndPredictions();
      pushToast({
        title: `Zone Added: ${created.name}`,
        detail: `Simulated capacity set to ${created.capacity.toLocaleString()} attendees.`,
        tone: "success",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to create zone.";
      setApiError(detail);
      pushToast({ title: "Zone Creation Failed", detail, tone: "error" });
    }
  };

  const updateZone = async (zoneId: string, payload: ApiZoneUpdate) => {
    try {
      const updated = await organizerApi.updateZone(zoneId, payload);
      const pred = predictionsByZone[zoneId];
      setZones((prev) =>
        prev.map((zone) =>
          zone.id === zoneId
            ? toFestivalZone(updated, pred?.prediction15m, pred?.prediction30m)
            : zone
        )
      );
      setBackendZoneStatuses((prev) => ({
        ...prev,
        [zoneId]: updated.density_status as ZoneStatus,
      }));
      await refreshAnalyticsAndPredictions();
      pushToast({
        title: `Zone Updated: ${updated.short_name}`,
        detail: `Shared simulated configuration saved (${updated.capacity.toLocaleString()} capacity).`,
        tone: "info",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to update zone.";
      setApiError(detail);
      pushToast({ title: "Zone Update Failed", detail, tone: "error" });
    }
  };

  const updateZoneCapacity = async (zoneId: string, newCapacity: number) => {
    await updateZone(zoneId, { capacity: Math.max(100, newCapacity) });
  };

  const recordZoneOccupancy = async (zoneId: string, occupancy: number) => {
    try {
      const clamped = Math.max(0, Math.round(occupancy));
      const targetZone = zones.find((z) => z.id === zoneId);
      const currentAsOfMs = targetZone?.asOf ? Date.parse(targetZone.asOf) : 0;
      const observedAt = new Date(
        Math.max(Date.now(), Number.isFinite(currentAsOfMs) ? currentAsOfMs + 60_000 : 0)
      ).toISOString();
      await organizerApi.recordOccupancy(zoneId, clamped, observedAt);
      const [updatedZone, history, predResult] = await Promise.all([
        organizerApi.getZone(zoneId),
        organizerApi.occupancyHistory(zoneId),
        refreshAnalyticsAndPredictions(),
      ]);
      const pred = predResult?.mappedPredictions[zoneId] ?? predictionsByZone[zoneId];
      setZones((prev) =>
        prev.map((z) =>
          z.id === zoneId ? toFestivalZone(updatedZone, pred?.prediction15m, pred?.prediction30m) : z
        )
      );
      setBackendZoneStatuses((prev) => ({
        ...prev,
        [zoneId]: (updatedZone.density_status as ZoneStatus) || "Optimal",
      }));
      setOccupancyHistoryByZone((prev) => ({
        ...prev,
        [zoneId]: history.map(toOccupancyHistorySample),
      }));
      setLastSyncLabel(
        `Synced ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
      );
      pushToast({
        title: `Occupancy Recorded: ${updatedZone.short_name}`,
        detail: `Updated to ${updatedZone.occupancy.toLocaleString()} (${updatedZone.density_pct}%).`,
        tone: "success",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to record occupancy.";
      setApiError(detail);
      pushToast({ title: "Occupancy Update Failed", detail, tone: "error" });
    }
  };

  const createIncident = async (payload: {
    type: string;
    zone: string;
    priority: IncidentPriority;
    description: string;
    assignedStaff: string;
  }) => {
    const zone = zones.find(
      (item) =>
        item.shortName === payload.zone || item.name === payload.zone || item.id === payload.zone
    );
    if (!zone) {
      pushToast({
        title: "Incident Creation Failed",
        detail: "Select a valid shared festival zone.",
        tone: "error",
      });
      return;
    }
    try {
      const created = await organizerApi.createIncident({
        type: payload.type,
        zone_id: zone.id,
        sector_detail: `${zone.name} (Operator Dispatch)`,
        priority: payload.priority,
        description: payload.description,
        assigned_staff: payload.assignedStaff || "Lead Ops S. Vance",
      });
      const newIncident = toIncident(created);
      setIncidents((prev) => [newIncident, ...prev]);
      setSelectedIncidentId(newIncident.id);
      await refreshAnalyticsAndPredictions();
      setNotifications((prev) => [
        {
          id: `NOTIF-${Date.now().toString().slice(-4)}`,
          title: `${newIncident.id}: ${newIncident.type} in ${newIncident.zone}`,
          summary: newIncident.description,
          detailedDescription: newIncident.description,
          category: "Incident Alerts",
          severity:
            payload.priority === "Critical" || payload.priority === "High" ? "High" : "Medium",
          timestamp: "Just now",
          sourceTelemetry: `${newIncident.id}-DISPATCH`,
          affectedZone: newIncident.zone,
          suggestedMitigation: newIncident.aiRecommendation,
          read: false,
          linkedAction: "incidents",
        },
        ...prev,
      ]);
      pushToast({
        title: `Incident ${newIncident.id} Logged`,
        detail: `${newIncident.type} assigned to ${newIncident.assignedStaff}`,
        tone: "warning",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to report incident.";
      setApiError(detail);
      pushToast({ title: "Incident Creation Failed", detail, tone: "error" });
    }
  };

  const updateIncidentStatus = async (id: string, status: IncidentStatus, note?: string) => {
    try {
      const updated = await organizerApi.updateIncident(id, {
        status,
        ...(note !== undefined ? { resolution_notes: note } : {}),
      });
      setIncidents((prev) =>
        prev.map((incident) => (incident.id === id ? toIncident(updated) : incident))
      );
      await refreshAnalyticsAndPredictions();
      pushToast({ title: `${id} marked as ${status}`, tone: status === "Resolved" ? "success" : "info" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to update incident.";
      setApiError(detail);
      pushToast({ title: "Incident Update Failed", detail, tone: "error" });
    }
  };

  const assignIncidentStaff = async (id: string, staff: string) => {
    const current = incidents.find((incident) => incident.id === id);
    try {
      const updated = await organizerApi.updateIncident(id, {
        assigned_staff: staff,
        ...(current?.status === "Active" ? { status: "Dispatched" } : {}),
      });
      setIncidents((prev) =>
        prev.map((incident) => (incident.id === id ? toIncident(updated) : incident))
      );
      await refreshAnalyticsAndPredictions();
      pushToast({ title: `Staff Assigned to ${id}`, detail: `${staff} dispatched to sector.`, tone: "info" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to assign staff.";
      setApiError(detail);
      pushToast({ title: "Assignment Failed", detail, tone: "error" });
    }
  };

  const updateIncidentPriority = async (id: string, priority: IncidentPriority) => {
    try {
      const updated = await organizerApi.updateIncident(id, { priority });
      setIncidents((prev) =>
        prev.map((incident) => (incident.id === id ? toIncident(updated) : incident))
      );
      await refreshAnalyticsAndPredictions();
      pushToast({
        title: `${id} Priority Updated: ${priority}`,
        detail: "Shared simulated priority alert updated.",
        tone: priority === "Critical" ? "error" : "warning",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to update incident priority.";
      setApiError(detail);
      pushToast({ title: "Priority Update Failed", detail, tone: "error" });
    }
  };

  const escalateIncident = async (id: string) => {
    await updateIncidentPriority(id, "Critical");
  };

  const saveIncidentNote = async (id: string, note: string) => {
    try {
      const updated = await organizerApi.updateIncident(id, { resolution_notes: note });
      setIncidents((prev) =>
        prev.map((incident) => (incident.id === id ? toIncident(updated) : incident))
      );
      pushToast({ title: `Resolution Notes Saved (${id})`, tone: "success" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to save resolution notes.";
      setApiError(detail);
      pushToast({ title: "Note Save Failed", detail, tone: "error" });
    }
  };

  const addIncidentTimelineNote = async (id: string, note: string) => {
    const trimmed = note.trim();
    if (!trimmed) return;
    try {
      const updated = await organizerApi.addIncidentTimeline(id, trimmed);
      setIncidents((prev) =>
        prev.map((incident) => (incident.id === id ? toIncident(updated) : incident))
      );
      pushToast({ title: `Timeline Updated (${id})`, detail: trimmed, tone: "info" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unable to add timeline entry.";
      setApiError(detail);
      pushToast({ title: "Timeline Update Failed", detail, tone: "error" });
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast({ title: "All notifications marked as read", tone: "info" });
  };

  const dismissNotification = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, dismissed: true, read: true } : n)));
    pushToast({ title: "Notification dismissed", tone: "info" });
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read && !n.dismissed).length,
    [notifications]
  );

  const hasUnsavedSettings = useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(draftSettings),
    [settings, draftSettings]
  );

  const saveSettings = () => {
    setSettings(draftSettings);
    pushToast({
      title: "Configuration Saved",
      detail: "Festival parameters and alert thresholds updated.",
      tone: "success",
    });
  };

  const discardSettings = () => {
    setDraftSettings(settings);
    pushToast({ title: "Changes Discarded", tone: "info" });
  };

  const inviteOperator = (name: string, role: string, sector: string) => {
    const newOp: OperatorMember = {
      id: `op-${Date.now().toString(36)}`,
      name,
      role,
      sector,
      status: "Active Now",
      avatar: INITIAL_OPERATORS[operators.length % INITIAL_OPERATORS.length].avatar,
    };
    setOperators((prev) => [...prev, newOp]);
    pushToast({
      title: `Invited ${name}`,
      detail: `${role} · ${sector}`,
      tone: "success",
    });
  };

  const toggleOperatorStatus = (id: string) => {
    setOperators((prev) =>
      prev.map((op) =>
        op.id === id
          ? { ...op, status: op.status === "Active Now" ? "Off Duty" : "Active Now" }
          : op
      )
    );
  };

  const createNewAgentSession = () => {
    const id = `sess-${Date.now().toString(36)}`;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const newSession: AgentSession = {
      id,
      title: "New Operational Inquiry",
      subtitle: "Ready for live telemetry analysis",
      timeLabel: nowTime,
      active: true,
      messages: [],
    };
    setAgentSessions((prev) => [newSession, ...prev.map((s) => ({ ...s, active: false }))]);
    setActiveSessionId(id);
  };

  const triggerManualSync = async () => {
    await refreshOrganizerData(true);
  };

  return (
    <FestiSenseContext.Provider
      value={{
        activePage,
        setActivePage,
        globalSearch,
        setGlobalSearch,
        zones,
        selectedZoneId,
        setSelectedZoneId,
        getZoneStatus,
        deployZoneDiversion,
        toggleZoneDiversion,
        addZone,
        updateZone,
        updateZoneCapacity,
        recordZoneOccupancy,
        occupancyHistoryByZone,
        fetchZoneOccupancyHistory,
        predictionsByZone,
        fetchZonePrediction,
        incidents,
        selectedIncidentId,
        setSelectedIncidentId,
        createIncident,
        updateIncidentStatus,
        assignIncidentStaff,
        updateIncidentPriority,
        escalateIncident,
        saveIncidentNote,
        addIncidentTimelineNote,
        notifications,
        selectedNotificationId,
        setSelectedNotificationId,
        markNotificationRead,
        markAllNotificationsRead,
        dismissNotification,
        unreadCount,
        settings,
        draftSettings,
        setDraftSettings,
        saveSettings,
        discardSettings,
        hasUnsavedSettings,
        operators,
        inviteOperator,
        toggleOperatorStatus,
        agentSessions,
        setAgentSessions,
        activeSessionId,
        setActiveSessionId,
        createNewAgentSession,
        toasts,
        pushToast,
        dismissToast,
        lastSyncLabel,
        hasHydrated,
        apiStatus,
        apiError,
        dashboardAnalytics,
        crowdAnalytics,
        incidentAnalytics,
        isSimulatedData: true,
        refreshOrganizerData: () => refreshOrganizerData(false),
        triggerManualSync,
      }}
    >
      {children}
    </FestiSenseContext.Provider>
  );
}

export function useFestiSense() {
  const ctx = useContext(FestiSenseContext);
  if (!ctx) {
    throw new Error("useFestiSense must be used inside FestiSenseProvider");
  }
  return ctx;
}
