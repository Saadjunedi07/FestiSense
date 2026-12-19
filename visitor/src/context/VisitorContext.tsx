import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  mapVisitorPreference,
  toAccessibilityFeature,
  toVisitorNavigationResult,
  toVisitorPlace,
  toVisitorSummary,
  type AccessibilityFeature,
  type VisitorNavigationResult,
  type VisitorPlace,
  type VisitorSummary,
} from '../api/mappers';
import { visitorApi } from '../api/visitorApi';
import type { RoutePreference } from '../data/festivalData';

export interface FetchNavigationParams {
  originId: string;
  destinationId: string;
  preference: RoutePreference;
  accessibilityMode: boolean;
  maxAlternatives?: number;
}

interface VisitorContextValue {
  summary: VisitorSummary | null;
  places: VisitorPlace[];
  placesById: Record<string, VisitorPlace>;
  accessibilityFeatures: AccessibilityFeature[];
  apiStatus: 'loading' | 'refreshing' | 'idle' | 'error';
  apiError: string | null;
  hasHydrated: boolean;
  lastSyncLabel: string;
  isSimulatedData: boolean;
  refreshVisitorData: () => Promise<void>;
  fetchNavigationRoutes: (
    params: FetchNavigationParams,
    signal?: AbortSignal
  ) => Promise<VisitorNavigationResult>;
}

const VisitorContext = createContext<VisitorContextValue | null>(null);

export function VisitorProvider({ children }: { children: React.ReactNode }) {
  const [summary, setSummary] = useState<VisitorSummary | null>(null);
  const [places, setPlaces] = useState<VisitorPlace[]>([]);
  const [accessibilityFeatures, setAccessibilityFeatures] = useState<AccessibilityFeature[]>([]);
  const [apiStatus, setApiStatus] = useState<'loading' | 'refreshing' | 'idle' | 'error'>(
    'loading'
  );
  const [apiError, setApiError] = useState<string | null>(null);
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const hasHydratedRef = useRef<boolean>(false);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>('Pending initial sync');

  const refreshVisitorData = useCallback(
    async (signal?: AbortSignal) => {
      setApiStatus(hasHydratedRef.current ? 'refreshing' : 'loading');
      setApiError(null);
      try {
        const [apiSummary, apiPlaces, apiAccessibility] = await Promise.all([
          visitorApi.getSummary(signal),
          visitorApi.listPlaces(signal),
          visitorApi.listAccessibility(signal),
        ]);
        if (signal?.aborted) return;

        const mappedSummary = toVisitorSummary(apiSummary);
        setSummary(mappedSummary);
        setPlaces(apiPlaces.map(toVisitorPlace));
        setAccessibilityFeatures(apiAccessibility.map(toAccessibilityFeature));
        hasHydratedRef.current = true;
        setHasHydrated(true);
        setLastSyncLabel(
          `Synced ${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })} (Sim ${new Date(mappedSummary.asOf).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'UTC',
          })} UTC)`
        );
        setApiStatus('idle');
      } catch (error) {
        if (signal?.aborted) return;
        const detail =
          error instanceof Error ? error.message : 'Unable to reach FestiSense shared backend.';
        setApiError(detail);
        setApiStatus('error');
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshVisitorData(controller.signal);
    return () => controller.abort();
  }, [refreshVisitorData]);

  const placesById = useMemo(
    () => Object.fromEntries(places.map((place) => [place.id, place])),
    [places]
  );

  const fetchNavigationRoutes = useCallback(
    async (
      params: FetchNavigationParams,
      signal?: AbortSignal
    ): Promise<VisitorNavigationResult> => {
      const requireAccessible = params.accessibilityMode || params.preference === 'accessible';
      const maxAlternatives = Math.min(3, Math.max(1, params.maxAlternatives ?? 1));
      const response = await visitorApi.navigate(
        {
          origin_id: params.originId,
          destination_id: params.destinationId,
          preference: mapVisitorPreference(params.preference, params.accessibilityMode),
          accessibility_mode: requireAccessible,
          max_alternatives: maxAlternatives,
        },
        signal
      );
      const mapped = toVisitorNavigationResult(response);
      if (requireAccessible) {
        const accessibleRoutes = mapped.routes.filter(
          (route) =>
            route.accessibilityCompliant && route.steps.every((step) => step.accessible)
        );
        if (accessibleRoutes.length === 0) {
          throw new Error(
            'No step-free accessible route is available between the selected locations.'
          );
        }
        return { ...mapped, routes: accessibleRoutes };
      }
      return mapped;
    },
    []
  );

  return (
    <VisitorContext.Provider
      value={{
        summary,
        places,
        placesById,
        accessibilityFeatures,
        apiStatus,
        apiError,
        hasHydrated,
        lastSyncLabel,
        isSimulatedData: summary?.simulated ?? true,
        refreshVisitorData: () => refreshVisitorData(),
        fetchNavigationRoutes,
      }}
    >
      {children}
    </VisitorContext.Provider>
  );
}

export function useVisitor() {
  const ctx = useContext(VisitorContext);
  if (!ctx) {
    throw new Error('useVisitor must be used inside VisitorProvider');
  }
  return ctx;
}

