import { useEffect, useMemo, useState } from 'react';
import {
  FESTIVAL_IMAGES,
  MAP_NODES,
  type MapNode,
  type RoutePreference,
} from '../data/festivalData';
import { ResilientImage } from '../components/ResilientImage';
import { useVisitor } from '../context/VisitorContext';
import type { VisitorRecommendedRoute } from '../api/mappers';

interface NavigationScreenProps {
  selectedOriginId: string;
  selectedDestinationId: string;
  routePreference: RoutePreference;
  accessibilityMode: boolean;
  audioCues: boolean;
  onSelectOrigin: (id: string) => void;
  onSelectDestination: (id: string) => void;
  onChangePreference: (pref: RoutePreference) => void;
  onToggleAudioCues: () => void;
}

const ORIGIN_OPTIONS: { id: string; label: string; x: number; y: number }[] = [
  { id: 'gate-a', label: 'Gate A Main Entrance', x: 18, y: 24 },
  { id: 'gate-b', label: 'Gate B East Concourse', x: 84, y: 60 },
  { id: 'gate-c', label: 'Gate C VIP Terrace Lift', x: 64, y: 54 },
  { id: 'zone-main-entrance', label: 'Main Entrance Plaza', x: 22, y: 28 },
  { id: 'zone-christmas-market', label: 'Christmas Market Plaza', x: 34, y: 66 },
];

const WAYPOINT_COORDS: Record<string, { x: number; y: number }> = {
  'gate-a': { x: 18, y: 24 },
  'gate-b': { x: 84, y: 60 },
  'gate-c': { x: 64, y: 54 },
  'zone-main-entrance': { x: 22, y: 28 },
  'zone-christmas-market': { x: 42, y: 48 },
  'zone-food-court': { x: 27, y: 38 },
  'zone-ice-rink': { x: 44, y: 44 },
  'zone-family': { x: 74, y: 64 },
  'zone-north-arena': { x: 52, y: 22 },
  ...Object.fromEntries(MAP_NODES.map((n) => [n.id, { x: n.xPercent, y: n.yPercent }])),
};

export function NavigationScreen({
  selectedOriginId,
  selectedDestinationId,
  routePreference,
  accessibilityMode,
  audioCues,
  onSelectOrigin,
  onSelectDestination,
  onChangePreference,
  onToggleAudioCues,
}: NavigationScreenProps) {
  const { placesById, fetchNavigationRoutes } = useVisitor();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [navigatingActive, setNavigatingActive] = useState(false);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [routes, setRoutes] = useState<VisitorRecommendedRoute[]>([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const enrichedNodes = useMemo(
    () =>
      MAP_NODES.map((node) => {
        const live = placesById[node.id];
        if (!live) return node;
        const density = live.crowdPct != null ? Math.round(live.crowdPct) : node.densityPercent;
        return {
          ...node,
          label: live.name,
          densityPercent: density,
          waitText: `${density}% crowd · ${live.accessibilityNote}`,
        };
      }),
    [placesById]
  );

  const selectedNode: MapNode = useMemo(() => {
    return enrichedNodes.find((n) => n.id === selectedDestinationId) ?? enrichedNodes[0];
  }, [enrichedNodes, selectedDestinationId]);

  const originPos = useMemo(() => {
    const match = ORIGIN_OPTIONS.find((opt) => opt.id === selectedOriginId);
    return match ? { x: match.x, y: match.y } : { x: 34, y: 66 };
  }, [selectedOriginId]);

  useEffect(() => {
    setActiveStepIdx(0);
    setNavigatingActive(false);
    setSelectedRouteIdx(0);
  }, [selectedOriginId, selectedDestinationId, routePreference, accessibilityMode]);

  useEffect(() => {
    const controller = new AbortController();
    setRouteLoading(true);
    setRouteError(null);
    void fetchNavigationRoutes(
      {
        originId: selectedOriginId,
        destinationId: selectedDestinationId,
        preference: routePreference,
        accessibilityMode,
        maxAlternatives: 3,
      },
      controller.signal
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setRoutes(result.routes);
        setSelectedRouteIdx(0);
        setRouteLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setRoutes([]);
        setRouteError(
          error instanceof Error ? error.message : 'Unable to calculate route from shared API.'
        );
        setRouteLoading(false);
      });
    return () => controller.abort();
  }, [
    accessibilityMode,
    fetchNavigationRoutes,
    retryNonce,
    routePreference,
    selectedDestinationId,
    selectedOriginId,
  ]);

  const activeRoute = routes[selectedRouteIdx] ?? routes[0] ?? null;

  const activeSteps = useMemo(() => {
    if (activeRoute && activeRoute.steps.length > 0) {
      return activeRoute.steps.map((step) => ({
        instruction: step.instruction,
        detail: `${step.distanceMeters}m · ~${step.durationMinutes} min${
          step.accessible ? ' · Step-free' : ' · Standard path'
        }`,
        icon: step.accessible ? 'accessible' : 'directions_walk',
      }));
    }
    return selectedNode.steps;
  }, [activeRoute, selectedNode.steps]);

  const filteredSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrichedNodes.slice(0, 6);
    return enrichedNodes.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.zone.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
    );
  }, [enrichedNodes, searchQuery]);

  const currentStep = activeSteps[activeStepIdx] ?? activeSteps[0];

  const speakInstruction = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filteredSuggestions.length > 0) {
      onSelectDestination(filteredSuggestions[0].id);
      setSearchFocused(false);
    }
  };

  const handleStartNavigation = () => {
    if (routeError && (accessibilityMode || routePreference === 'accessible')) {
      return;
    }
    const nextState = !navigatingActive;
    setNavigatingActive(nextState);
    if (nextState) {
      setActiveStepIdx(0);
      if (audioCues && currentStep) {
        speakInstruction(
          `Starting ${
            accessibilityMode || routePreference === 'accessible'
              ? 'step-free '
              : ''
          }navigation to ${selectedNode.label}. ${activeSteps[0].instruction}. ${activeSteps[0].detail}`
        );
      }
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleNextStep = () => {
    if (activeStepIdx < activeSteps.length - 1) {
      const next = activeStepIdx + 1;
      setActiveStepIdx(next);
      if (audioCues) {
        speakInstruction(`${activeSteps[next].instruction}. ${activeSteps[next].detail}`);
      }
    } else {
      setNavigatingActive(false);
      if (audioCues) {
        speakInstruction(`You have arrived at ${selectedNode.label}.`);
      }
    }
  };

  const routeSvgPath = useMemo(() => {
    if (activeRoute && activeRoute.waypoints.length >= 2) {
      const points = activeRoute.waypoints
        .map((id) => WAYPOINT_COORDS[id])
        .filter((pt): pt is { x: number; y: number } => Boolean(pt));
      if (points.length >= 2) {
        return points
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
          .join(' ');
      }
    }
    const midX = (originPos.x + selectedNode.xPercent) / 2 + 6;
    const midY = (originPos.y + selectedNode.yPercent) / 2 - 4;
    return `M ${originPos.x} ${originPos.y} Q ${midX} ${midY} ${selectedNode.xPercent} ${selectedNode.yPercent}`;
  }, [activeRoute, originPos.x, originPos.y, selectedNode.xPercent, selectedNode.yPercent]);

  const routeBadgeLabel =
    routePreference === 'accessible' || accessibilityMode
      ? activeRoute?.accessibilityCompliant === false
        ? 'Inaccessible Filtered'
        : 'Step-Free Verified'
      : routePreference === 'emergency'
      ? 'Emergency Egress'
      : routePreference === 'fastest'
      ? 'Fastest Path'
      : activeRoute?.simulated
      ? 'Simulated AI Route'
      : 'AI Recommended';

  const displayDistance = activeRoute ? activeRoute.totalDistanceMeters : selectedNode.distanceMeters;
  const displayMinutes = activeRoute
    ? Math.max(1, Math.round(activeRoute.estimatedDurationMinutes))
    : selectedNode.durationMinutes;
  const displayRouteTitle = activeRoute ? activeRoute.rationale : selectedNode.routeTitle;
  const displayDensity = activeRoute
    ? Math.round(activeRoute.crowdExposurePct)
    : selectedNode.densityPercent;
  const displayStepFree = activeRoute ? activeRoute.accessibilityCompliant : selectedNode.stepFree;
  const foodCourtCrowd = placesById['food-court']?.crowdPct;

  return (
    <div className="relative flex-1 flex flex-col min-h-[calc(100dvh-4rem)] overflow-hidden">
      {/* Interactive Map Interface Background */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-surface-dim">
        <div className="w-full h-full opacity-70 filter contrast-125">
          <ResilientImage
            asset={FESTIVAL_IMAGES.tacticalMap}
            className="w-full h-full object-cover"
          />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-b from-surface-dim/50 via-transparent to-surface-dim/80 pointer-events-none"
          aria-hidden="true"
        />

        {/* Animated SVG Route Overlay */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none z-10"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="routeGlow" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#4cd7f6" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            d={routeSvgPath}
            fill="none"
            stroke="#4cd7f6"
            strokeWidth="1.2"
            strokeOpacity="0.25"
            strokeLinecap="round"
          />
          <path
            d={routeSvgPath}
            fill="none"
            stroke="url(#routeGlow)"
            strokeWidth="0.65"
            strokeDasharray={navigatingActive ? '1.8 1.2' : '2 1.5'}
            strokeLinecap="round"
          />
        </svg>

        {/* Top Floating Search Bar */}
        <div className="absolute top-4 md:top-6 left-1/2 -translate-x-1/2 w-11/12 max-w-lg z-30">
          <form
            onSubmit={handleSearchSubmit}
            className="bg-surface-container-high/95 backdrop-blur-md border border-outline-variant/35 rounded-xl p-2 shadow-lg flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-secondary pl-2">search</span>
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search stages, food, or amenities..."
              aria-label="Search stages, food, or amenities"
              className="bg-transparent border-none text-on-surface placeholder:text-on-surface-variant text-body-md w-full focus:outline-none focus:ring-0"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1.5 text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            ) : null}
            <button
              type="submit"
              className="bg-primary-container text-on-primary-container px-4 py-2 rounded-lg text-label-md font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              Go
            </button>
          </form>

          {searchFocused && (
            <div className="mt-2 bg-surface-container-high/95 backdrop-blur-md border border-outline-variant/40 rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto divide-y divide-outline-variant/20">
              {filteredSuggestions.length === 0 ? (
                <div className="p-3 text-body-sm text-on-surface-variant">
                  No matching stages or amenities found.
                </div>
              ) : (
                filteredSuggestions.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      onSelectDestination(node.id);
                      setSearchQuery(node.label);
                      setSearchFocused(false);
                    }}
                    className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-surface-bright transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-body-md font-medium text-on-surface">
                        {node.label}
                      </div>
                      <div className="text-label-sm text-on-surface-variant">
                        {node.zone} · {node.waitText}
                      </div>
                    </div>
                    <span className="text-label-sm text-secondary tabular-nums shrink-0">
                      {node.distanceMeters}m
                    </span>
                  </button>
                ))
              )}
              <button
                type="button"
                onClick={() => setSearchFocused(false)}
                className="w-full py-2 text-center text-label-sm text-on-surface-variant hover:text-on-surface bg-surface-container-low cursor-pointer"
              >
                Close suggestions
              </button>
            </div>
          )}

          {/* Quick Mode Selector Strip */}
          <div className="mt-2 flex items-center justify-center gap-2 flex-wrap">
            <select
              aria-label="Starting location"
              value={selectedOriginId}
              onChange={(e) => onSelectOrigin(e.target.value)}
              className="px-3 py-1 rounded-full text-label-sm bg-surface-container-high/90 text-on-surface border border-outline-variant/35 backdrop-blur-md focus:outline-none cursor-pointer"
            >
              {ORIGIN_OPTIONS.map((origin) => (
                <option key={origin.id} value={origin.id} className="bg-surface-container">
                  From: {origin.label}
                </option>
              ))}
            </select>
            {(
              [
                { id: 'optimal', label: 'Quiet AI' },
                { id: 'accessible', label: 'Step-Free' },
                { id: 'fastest', label: 'Fastest' },
                { id: 'emergency', label: 'Exits' },
              ] as { id: RoutePreference; label: string }[]
            ).map((mode) => {
              const active = routePreference === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    onChangePreference(mode.id);
                    if (mode.id === 'emergency') {
                      onSelectDestination('emergency-exit');
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-label-sm transition-colors backdrop-blur-md cursor-pointer ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container font-semibold'
                      : 'bg-surface-container-high/85 text-on-surface-variant border border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Congested Bottleneck Pin */}
        <button
          type="button"
          onClick={() => onSelectDestination('food-court')}
          style={{ left: '25%', top: '34%' }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 cursor-pointer group"
        >
          <span className="bg-error text-on-error text-label-sm px-2 py-0.5 rounded-full mb-1 font-semibold shadow">
            {foodCourtCrowd != null ? `Congested (${Math.round(foodCourtCrowd)}%)` : 'Congested'}
          </span>
          <div className="w-8 h-8 rounded-full bg-error-container border-2 border-error flex items-center justify-center text-error shadow-lg group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined text-sm">local_fire_department</span>
          </div>
        </button>

        {/* Main Stage Pin */}
        <button
          type="button"
          onClick={() => onSelectDestination('main-stage')}
          style={{ left: '66%', top: '48%' }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 cursor-pointer group"
        >
          <span
            className={`text-label-sm px-2 py-0.5 rounded-full mb-1 font-semibold shadow ${
              selectedNode.id === 'main-stage'
                ? 'bg-secondary text-on-secondary'
                : 'bg-secondary-container text-on-secondary-container'
            }`}
          >
            Main Stage
          </span>
          <div
            className={`w-10 h-10 rounded-full bg-secondary text-on-secondary flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 ${
              selectedNode.id === 'main-stage'
                ? 'ring-4 ring-secondary/50 scale-110'
                : 'ring-4 ring-secondary/20'
            }`}
          >
            <span className="material-symbols-outlined icon-filled">bolt</span>
          </div>
        </button>

        {/* Interactive Secondary Map Nodes */}
        {enrichedNodes.filter((n) =>
          ['sunset-stage', 'ice-rink', 'north-pole-grotto', 'north-stage', 'restrooms-central', 'emergency-exit'].includes(
            n.id
          )
        ).map((node) => {
          const isSelected = selectedNode.id === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectDestination(node.id)}
              style={{ left: `${node.xPercent}%`, top: `${node.yPercent}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 cursor-pointer group"
            >
              <span
                className={`text-label-sm px-2 py-0.5 rounded-full mb-1 whitespace-nowrap shadow transition-colors ${
                  isSelected
                    ? 'bg-primary-container text-on-primary-container font-semibold'
                    : 'bg-surface-container-highest/90 text-on-surface border border-outline-variant/30'
                }`}
              >
                {node.label}
              </span>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-110 ${
                  isSelected
                    ? 'bg-secondary text-on-secondary ring-4 ring-secondary/40 scale-110'
                    : node.category === 'exit'
                    ? 'bg-tertiary-container text-on-tertiary-container border border-tertiary'
                    : 'bg-surface-container-high text-secondary border border-secondary/50'
                }`}
              >
                <span className="material-symbols-outlined text-sm icon-filled">
                  {node.category === 'stage'
                    ? 'music_note'
                    : node.category === 'exit'
                    ? 'emergency'
                    : node.category === 'amenity'
                    ? 'accessible'
                    : 'star'}
                </span>
              </div>
            </button>
          );
        })}

        {/* Current Visitor Location Indicator */}
        <div
          style={{ left: `${originPos.x}%`, top: `${originPos.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20 pointer-events-none"
        >
          <div className="w-6 h-6 rounded-full bg-primary animate-ping absolute" />
          <div className="w-6 h-6 rounded-full bg-primary-container border-2 border-primary flex items-center justify-center shadow-xl relative">
            <span className="material-symbols-outlined text-xs text-on-primary-container">
              my_location
            </span>
          </div>
          <span className="bg-surface-container-highest text-on-surface text-label-sm px-2 py-0.5 rounded-md mt-1 border border-outline-variant/20 whitespace-nowrap shadow">
            You are here
          </span>
        </div>
      </div>

      {/* Floating Guidance & Route Card Overlay */}
      <div className="relative z-20 mt-auto max-w-2xl w-full mx-auto p-4 pb-24 md:pb-6 space-y-3 pointer-events-none">
        {/* Turn-by-Turn Guidance Pill */}
        <div className="pointer-events-auto bg-surface-container-high/95 backdrop-blur-md border border-outline-variant/35 rounded-xl p-3 shadow-xl flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">{currentStep.icon}</span>
            </div>
            <div className="min-w-0">
              <div className="text-headline-sm text-on-surface font-medium truncate">
                {currentStep.instruction}
              </div>
              <div className="text-body-sm text-on-surface-variant truncate">
                {currentStep.detail}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {navigatingActive && (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-2.5 py-1.5 rounded-lg bg-secondary-container text-on-secondary-container text-label-sm font-semibold hover:opacity-90 cursor-pointer"
              >
                {activeStepIdx < activeSteps.length - 1 ? 'Next Turn' : 'Arrive'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onToggleAudioCues();
                speakInstruction(`${currentStep.instruction}. ${currentStep.detail}`);
              }}
              aria-label="Speak turn-by-turn instruction"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                audioCues ? 'text-secondary bg-surface-container' : 'text-on-surface-variant hover:text-secondary'
              }`}
            >
              <span className="material-symbols-outlined">volume_up</span>
            </button>
          </div>
        </div>

        {/* Optimal Quiet Route Recommendation Card */}
        <div className="pointer-events-auto bg-surface-container/95 backdrop-blur-md border border-outline-variant/40 rounded-xl p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <span className="bg-secondary-container/20 text-secondary p-1.5 rounded-lg flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-sm">alt_route</span>
              </span>
              <div className="min-w-0">
                <span className="text-headline-sm text-on-surface font-semibold block truncate">
                  {routeLoading ? 'Calculating simulated route...' : displayRouteTitle}
                </span>
                <span className="text-label-sm text-on-surface-variant block truncate">
                  To {selectedNode.label} · {selectedNode.zone}
                </span>
              </div>
            </div>
            <span className="bg-secondary-container text-on-secondary-container px-2.5 py-1 rounded-full text-label-sm font-semibold whitespace-nowrap shrink-0">
              {routeBadgeLabel}
            </span>
          </div>

          {routeError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-error-container/30 border border-error/40 text-body-sm text-on-error-container flex items-center justify-between gap-2"
            >
              <span>{routeError}</span>
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="px-2.5 py-1 rounded bg-error text-on-error text-label-sm font-semibold shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {routes.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              {routes.map((alt, idx) => (
                <button
                  key={alt.routeId}
                  type="button"
                  onClick={() => {
                    setSelectedRouteIdx(idx);
                    setActiveStepIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-label-sm font-medium cursor-pointer transition-colors ${
                    idx === selectedRouteIdx
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/30 hover:text-on-surface'
                  }`}
                >
                  Alt {idx + 1}: {Math.max(1, Math.round(alt.estimatedDurationMinutes))}m ·{' '}
                  {alt.totalDistanceMeters}m
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-surface-container-low p-3 rounded-lg border border-outline-variant/20">
              <div className="text-label-sm text-on-surface-variant">Walking Distance</div>
              <div className="text-headline-md text-on-surface mt-0.5 font-semibold tabular-nums">
                {displayDistance}m
              </div>
            </div>
            <div className="bg-surface-container-low p-3 rounded-lg border border-outline-variant/20">
              <div className="text-label-sm text-on-surface-variant">Estimated Time</div>
              <div className="text-headline-md text-secondary mt-0.5 font-semibold tabular-nums">
                {displayMinutes} mins
              </div>
            </div>
          </div>

          <div className="flex space-x-2 pt-1">
            <button
              type="button"
              onClick={handleStartNavigation}
              disabled={Boolean(routeError && (accessibilityMode || routePreference === 'accessible'))}
              className={`flex-1 py-2.5 px-4 rounded-xl text-label-md font-bold shadow-lg transition-all flex items-center justify-center space-x-2 active:scale-98 cursor-pointer min-h-[44px] disabled:opacity-45 disabled:cursor-not-allowed ${
                navigatingActive
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-primary-container text-on-primary-container hover:bg-primary-container/90'
              }`}
            >
              <span className="material-symbols-outlined text-sm">
                {navigatingActive ? 'stop_circle' : 'navigation'}
              </span>
              <span>
                {navigatingActive
                  ? `Navigating (Step ${activeStepIdx + 1}/${activeSteps.length})`
                  : 'Start Navigation'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDetailsOpen(true)}
              className="bg-surface-variant text-on-surface px-4 py-2.5 rounded-xl text-label-md hover:bg-surface-bright transition-all active:scale-98 cursor-pointer min-h-[44px]"
            >
              Details
            </button>
          </div>
        </div>
      </div>

      {/* Route Details Modal / Sheet */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 backdrop-blur-sm p-0 md:p-4">
          <div className="w-full max-w-lg bg-surface-container border border-outline-variant/40 rounded-t-3xl md:rounded-2xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-label-sm text-secondary uppercase tracking-wider">
                  Route Telemetry Breakdown
                </div>
                <h3 className="text-headline-md text-on-surface font-semibold mt-0.5">
                  {displayRouteTitle} → {selectedNode.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                aria-label="Close route details"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-surface-container-high p-3 rounded-xl border border-outline-variant/25">
                <div className="text-label-sm text-on-surface-variant">Distance</div>
                <div className="text-headline-sm text-on-surface font-bold tabular-nums">
                  {displayDistance}m
                </div>
              </div>
              <div className="bg-surface-container-high p-3 rounded-xl border border-outline-variant/25">
                <div className="text-label-sm text-on-surface-variant">Exposure</div>
                <div className="text-headline-sm text-secondary font-bold tabular-nums">
                  {displayDensity}%
                </div>
              </div>
              <div className="bg-surface-container-high p-3 rounded-xl border border-outline-variant/25">
                <div className="text-label-sm text-on-surface-variant">Access</div>
                <div className="text-headline-sm text-tertiary font-bold">
                  {displayStepFree ? 'Step-Free' : 'Standard'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeSteps.map((step, index) => (
                <div
                  key={`${step.instruction}-${index}`}
                  className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/20"
                >
                  <div className="w-8 h-8 rounded-lg bg-secondary-container/20 text-secondary flex items-center justify-center shrink-0 font-bold text-label-md tabular-nums">
                    {index + 1}
                  </div>
                  <div>
                    <div className="text-body-md font-medium text-on-surface">
                      {step.instruction}
                    </div>
                    <div className="text-body-sm text-on-surface-variant">{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setDetailsOpen(false);
                if (!navigatingActive) handleStartNavigation();
              }}
              className="w-full py-3 rounded-xl bg-primary-container text-on-primary-container font-semibold text-body-md hover:opacity-90 transition-opacity cursor-pointer"
            >
              Start Guided Navigation
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
