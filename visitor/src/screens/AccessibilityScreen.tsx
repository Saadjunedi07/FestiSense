import { useEffect, useMemo, useState } from 'react';
import { ACCESSIBLE_ENTRANCES, type RoutePreference } from '../data/festivalData';
import { useVisitor } from '../context/VisitorContext';
import type { VisitorRecommendedRoute } from '../api/mappers';

interface AccessibilityScreenProps {
  audioCues: boolean;
  onToggleAudioCues: () => void;
  onNavigateToDestination: (
    destinationId: string,
    preference?: RoutePreference,
    originId?: string
  ) => void;
}

const DESTINATION_OPTIONS = [
  { id: 'main-stage', label: 'Main Amphitheater Stage', distance: 450, mins: 6 },
  { id: 'sunset-stage', label: 'Sunset Stage', distance: 390, mins: 5 },
  { id: 'north-stage', label: 'North Arena Stage', distance: 380, mins: 5 },
  { id: 'ice-rink', label: 'Ice Rink', distance: 210, mins: 3 },
  { id: 'north-pole-grotto', label: 'North Pole Grotto', distance: 520, mins: 7 },
];

export function AccessibilityScreen({
  audioCues,
  onToggleAudioCues,
  onNavigateToDestination,
}: AccessibilityScreenProps) {
  const { accessibilityFeatures, placesById, fetchNavigationRoutes } = useVisitor();
  const [startingPointId, setStartingPointId] = useState('gate-a');
  const [destinationId, setDestinationId] = useState('main-stage');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [accessibleRoutes, setAccessibleRoutes] = useState<VisitorRecommendedRoute[]>([]);
  const [routesLoading, setRoutesLoading] = useState(false);
  const [routesError, setRoutesError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const entranceList = useMemo(() => {
    const apiEntrances = accessibilityFeatures.filter((f) => f.featureType === 'entrance');
    if (apiEntrances.length > 0) {
      return apiEntrances.map((feature) => ({
        id: feature.id,
        name: feature.name,
        statusText: `${feature.status} · ${feature.details}`,
        statusColor: feature.id === 'gate-c' ? ('amber' as const) : ('emerald' as const),
        icon: feature.id === 'gate-c' ? ('info' as const) : ('check_circle' as const),
        pointLabel: feature.name,
      }));
    }
    return ACCESSIBLE_ENTRANCES;
  }, [accessibilityFeatures]);

  useEffect(() => {
    const controller = new AbortController();
    setRoutesLoading(true);
    setRoutesError(null);
    void fetchNavigationRoutes(
      {
        originId: startingPointId,
        destinationId,
        preference: 'accessible',
        accessibilityMode: true,
        maxAlternatives: 3,
      },
      controller.signal
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setAccessibleRoutes(result.routes);
        setSelectedRouteId(result.routes[0]?.routeId ?? '');
        setRoutesLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setAccessibleRoutes([]);
        setSelectedRouteId('');
        setRoutesError(
          error instanceof Error
            ? error.message
            : 'Unable to calculate step-free accessible routes.'
        );
        setRoutesLoading(false);
      });
    return () => controller.abort();
  }, [destinationId, fetchNavigationRoutes, retryNonce, startingPointId]);

  const quietZonesCount = useMemo(() => {
    const apiQuiet = Object.values(placesById).filter((p) => p.category === 'quiet-zone').length;
    return apiQuiet > 0 ? apiQuiet : 2;
  }, [placesById]);

  const selectedDestination =
    DESTINATION_OPTIONS.find((d) => d.id === destinationId) ?? DESTINATION_OPTIONS[0];
  const northGardenPlace = placesById['north-garden-retreat'];
  const eastOasisPlace = placesById['east-oasis-lounge'];
  const centralRestroomsPlace = placesById['restrooms-central'];
  const northRestroomsPlace = placesById['restrooms-north'];

  const handleToggleAudio = () => {
    const next = !audioCues;
    onToggleAudioCues();
    if (next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(
        new SpeechSynthesisUtterance('Audio cues enabled for step-free navigation.')
      );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Welcome / Status Banner */}
      <section className="bg-surface-container-low p-6 rounded-xl border border-outline-variant/30 relative overflow-hidden">
        <div
          className="absolute right-0 top-0 w-96 h-full opacity-10 bg-gradient-to-l from-secondary to-transparent pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-headline-lg text-on-surface mb-1 font-semibold">
              Accessibility Command Center
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Real-time telemetry for step-free routes, sensory maps, and barrier-free facilities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-surface-container-high px-4 py-3 rounded-xl border border-outline-variant/50 text-center">
              <span className="block text-label-sm text-on-surface-variant">
                Accessible Entrances
              </span>
              <span className="text-headline-md text-secondary font-bold tabular-nums">
                {entranceList.length} / {entranceList.length} Operational
              </span>
            </div>
            <div className="bg-surface-container-high px-4 py-3 rounded-xl border border-outline-variant/50 text-center">
              <span className="block text-label-sm text-on-surface-variant">Quiet Zones</span>
              <span className="text-headline-md text-tertiary font-bold tabular-nums">
                {quietZonesCount} Open Near You
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Grid Layout for Bento / Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Step-Free Route Selector & Low-Sensory Pathways */}
        <div className="lg:col-span-2 space-y-6">
          {/* Step-Free Route Selector Card */}
          <section className="bg-surface-container p-6 rounded-xl border border-outline-variant/30 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-headline-md text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-secondary icon-filled">map</span>
                <span>Step-Free Route Selector</span>
              </h2>
              <span className="text-label-md bg-primary-container text-on-primary-container px-3 py-1 rounded-full whitespace-nowrap">
                Optimized for Mobility
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/40">
                <label
                  htmlFor="access-start-select"
                  className="block text-label-md text-on-surface-variant mb-1.5"
                >
                  Starting Point
                </label>
                <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-xl border border-outline-variant/20 gap-2">
                  <select
                    id="access-start-select"
                    value={startingPointId}
                    onChange={(e) => setStartingPointId(e.target.value)}
                    className="bg-transparent text-body-lg text-on-surface font-medium w-full focus:outline-none cursor-pointer"
                  >
                    {entranceList.map((entrance) => (
                      <option
                        key={entrance.id}
                        value={entrance.id}
                        className="bg-surface-container text-on-surface"
                      >
                        {entrance.pointLabel}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined text-secondary shrink-0">
                    my_location
                  </span>
                </div>
              </div>

              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/40">
                <label
                  htmlFor="access-dest-select"
                  className="block text-label-md text-on-surface-variant mb-1.5"
                >
                  Destination Stage
                </label>
                <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-xl border border-outline-variant/20 gap-2">
                  <select
                    id="access-dest-select"
                    value={destinationId}
                    onChange={(e) => setDestinationId(e.target.value)}
                    className="bg-transparent text-body-lg text-on-surface font-medium w-full focus:outline-none cursor-pointer"
                  >
                    {DESTINATION_OPTIONS.map((dest) => (
                      <option
                        key={dest.id}
                        value={dest.id}
                        className="bg-surface-container text-on-surface"
                      >
                        {dest.label}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined text-tertiary shrink-0">flag</span>
                </div>
              </div>
            </div>

            {/* Route Options List */}
            <div className="space-y-3">
              {routesLoading && (
                <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/30 text-body-sm text-on-surface-variant">
                  Calculating verified step-free routes from {startingPointId.toUpperCase()}...
                </div>
              )}

              {routesError && (
                <div
                  role="alert"
                  className="bg-error-container/30 p-4 rounded-xl border border-error/40 text-body-sm text-on-error-container flex items-center justify-between gap-3"
                >
                  <span>{routesError}</span>
                  <button
                    type="button"
                    onClick={() => setRetryNonce((n) => n + 1)}
                    className="px-3 py-1 rounded-lg bg-error text-on-error text-label-sm font-semibold cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!routesLoading &&
                !routesError &&
                accessibleRoutes.map((route, idx) => {
                  const selected = (selectedRouteId || accessibleRoutes[0]?.routeId) === route.routeId;
                  return (
                    <button
                      key={route.routeId}
                      type="button"
                      onClick={() => setSelectedRouteId(route.routeId)}
                      className={`w-full text-left bg-surface-container-high p-4 rounded-xl flex items-center justify-between gap-4 cursor-pointer hover:bg-surface-bright transition-all ${
                        selected
                          ? 'border-2 border-secondary'
                          : 'border border-outline-variant/30'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`p-3 rounded-xl shrink-0 ${
                            selected
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          <span className="material-symbols-outlined text-2xl icon-filled">
                            {idx === 0 ? 'accessible' : 'route'}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-headline-sm text-on-surface font-medium">
                            {route.rationale} (Option {idx + 1})
                          </h3>
                          <p className="text-body-sm text-on-surface-variant">
                            Step-free verified · {route.steps.length} segments ·{' '}
                            {Math.round(route.crowdExposurePct)}% crowd exposure
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span
                          className={`block text-headline-sm font-bold ${
                            selected ? 'text-secondary' : 'text-on-surface'
                          }`}
                        >
                          {Math.max(1, Math.round(route.estimatedDurationMinutes))} mins
                        </span>
                        <span className="text-label-sm text-on-surface-variant">
                          {route.totalDistanceMeters}m distance
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Touch-friendly Large Controls */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={routesLoading || Boolean(routesError) || accessibleRoutes.length === 0}
                onClick={() =>
                  onNavigateToDestination(selectedDestination.id, 'accessible', startingPointId)
                }
                className="flex-1 bg-primary-container text-on-primary-container py-4 px-6 rounded-xl text-headline-sm font-bold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all shadow-lg cursor-pointer min-h-[56px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-xl">navigation</span>
                <span>Start Guided Navigation</span>
              </button>
              <button
                type="button"
                onClick={handleToggleAudio}
                className={`py-4 px-6 rounded-xl text-headline-sm font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer min-h-[56px] ${
                  audioCues
                    ? 'bg-secondary-container text-on-secondary-container font-semibold'
                    : 'bg-surface-container-highest text-on-surface hover:bg-surface-bright'
                }`}
              >
                <span className="material-symbols-outlined text-xl">
                  {audioCues ? 'volume_up' : 'volume_off'}
                </span>
                <span>{audioCues ? 'Audio Cues On' : 'Audio Cues Off'}</span>
              </button>
            </div>
          </section>

          {/* Low-Sensory Pathways & Quiet Zones */}
          <section className="bg-surface-container p-6 rounded-xl border border-outline-variant/30 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-headline-md text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-tertiary icon-filled">spa</span>
                <span>Low-Sensory Pathways &amp; Quiet Zones</span>
              </h2>
              <span className="text-label-md bg-tertiary-container text-on-tertiary-container px-3 py-1 rounded-full whitespace-nowrap">
                Calm Environment
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/30 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-headline-sm text-on-surface font-semibold">
                      {northGardenPlace?.name ?? 'North Garden Retreat'}
                    </span>
                    <span className="bg-emerald-500/20 text-emerald-300 text-label-sm px-2 py-0.5 rounded whitespace-nowrap tabular-nums">
                      Very Quiet (38 dB)
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant mb-4">
                    {northGardenPlace?.accessibilityNote ??
                      'Acoustic dampening canopies installed. Low lighting and seating available.'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-outline-variant/20">
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {northGardenPlace?.crowdPct != null
                      ? `${Math.round(northGardenPlace.crowdPct)}% crowd · 120m away`
                      : '120m away'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToDestination('north-garden-retreat', 'accessible', startingPointId)
                    }
                    className="bg-surface-container text-secondary px-3.5 py-2 rounded-lg text-label-md hover:bg-secondary-container hover:text-on-secondary-container transition-all cursor-pointer min-h-[40px]"
                  >
                    Direct Route
                  </button>
                </div>
              </div>

              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/30 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-headline-sm text-on-surface font-semibold">
                      {eastOasisPlace?.name ?? 'East Oasis Lounge'}
                    </span>
                    <span className="bg-emerald-500/20 text-emerald-300 text-label-sm px-2 py-0.5 rounded whitespace-nowrap tabular-nums">
                      Quiet (45 dB)
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant mb-4">
                    {eastOasisPlace?.accessibilityNote ??
                      'Designated sensory breakout room with weighted blankets and dim lighting.'}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-outline-variant/20">
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {eastOasisPlace?.crowdPct != null
                      ? `${Math.round(eastOasisPlace.crowdPct)}% crowd · 250m away`
                      : '250m away'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToDestination('east-oasis-lounge', 'accessible', startingPointId)
                    }
                    className="bg-surface-container text-secondary px-3.5 py-2 rounded-lg text-label-md hover:bg-secondary-container hover:text-on-secondary-container transition-all cursor-pointer min-h-[40px]"
                  >
                    Direct Route
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Accessible Entrances & Restrooms Status */}
        <div className="space-y-6">
          {/* Accessible Entrances List */}
          <section className="bg-surface-container p-6 rounded-xl border border-outline-variant/30 shadow-md">
            <div className="flex items-center justify-between mb-4 gap-2">
              <h2 className="text-headline-md text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-secondary icon-filled">
                  door_sliding
                </span>
                <span>Accessible Entrances</span>
              </h2>
              <span className="text-label-sm text-on-surface-variant whitespace-nowrap">
                Ramp &amp; Elevator Status
              </span>
            </div>

            <div className="space-y-3">
              {entranceList.map((entrance) => {
                const isSelected = startingPointId === entrance.id;
                return (
                  <button
                    key={entrance.id}
                    type="button"
                    onClick={() => setStartingPointId(entrance.id)}
                    className={`w-full text-left bg-surface-container-high p-3.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer hover:bg-surface-bright ${
                      isSelected
                        ? 'border-2 border-secondary'
                        : 'border border-outline-variant/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-3 h-3 rounded-full shrink-0 ${
                          entrance.statusColor === 'emerald' ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <h3 className="text-headline-sm text-on-surface truncate">
                          {entrance.name}
                        </h3>
                        <p className="text-label-sm text-on-surface-variant truncate">
                          {entrance.statusText}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`material-symbols-outlined text-xl shrink-0 ${
                        entrance.statusColor === 'emerald' ? 'text-secondary' : 'text-amber-400'
                      }`}
                    >
                      {entrance.icon}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Nearby Accessible Restrooms */}
          <section className="bg-surface-container p-6 rounded-xl border border-outline-variant/30 shadow-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-headline-md text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-secondary icon-filled">wc</span>
                <span>Accessible Restrooms</span>
              </h2>
              <span className="text-label-sm text-on-surface-variant">Queue status</span>
            </div>

            <div className="space-y-3">
              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/30 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-headline-sm text-on-surface font-medium">
                    {centralRestroomsPlace?.name ?? 'Central Pavilion Restrooms'}
                  </h3>
                  <p className="text-body-sm text-on-surface-variant">
                    {centralRestroomsPlace?.accessibilityNote ??
                      'Automatic doors, grab rails, adult changing table.'}
                  </p>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="bg-emerald-500/20 text-emerald-300 text-label-sm px-2 py-0.5 rounded tabular-nums">
                      Short Wait (2 mins)
                    </span>
                    <span className="text-label-sm text-on-surface-variant tabular-nums">
                      80m away
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToDestination('restrooms-central', 'accessible', startingPointId)
                  }
                  aria-label="Directions to Central Pavilion Restrooms"
                  className="min-h-[44px] min-w-[44px] bg-surface-container p-3 rounded-xl text-secondary hover:bg-secondary-container hover:text-on-secondary-container transition-all shrink-0 cursor-pointer flex items-center justify-center"
                >
                  <span className="material-symbols-outlined">directions</span>
                </button>
              </div>

              <div className="bg-surface-container-high p-4 rounded-xl border border-outline-variant/30 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-headline-sm text-on-surface font-medium">
                    {northRestroomsPlace?.name ?? 'Stage North Facility'}
                  </h3>
                  <p className="text-body-sm text-on-surface-variant">
                    {northRestroomsPlace?.accessibilityNote ??
                      'Spacious turning radius, emergency pull cords.'}
                  </p>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="bg-amber-500/20 text-amber-300 text-label-sm px-2 py-0.5 rounded tabular-nums">
                      Moderate Wait (6 mins)
                    </span>
                    <span className="text-label-sm text-on-surface-variant tabular-nums">
                      160m away
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigateToDestination('restrooms-north', 'accessible', startingPointId)
                  }
                  aria-label="Directions to Stage North Facility"
                  className="min-h-[44px] min-w-[44px] bg-surface-container p-3 rounded-xl text-secondary hover:bg-secondary-container hover:text-on-secondary-container transition-all shrink-0 cursor-pointer flex items-center justify-center"
                >
                  <span className="material-symbols-outlined">directions</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
