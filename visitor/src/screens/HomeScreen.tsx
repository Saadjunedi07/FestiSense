import { useMemo, useRef, useState } from 'react';
import {
  ALL_ATTRACTIONS,
  FESTIVAL_IMAGES,
  NEARBY_FACILITIES,
  POPULAR_ATTRACTIONS,
  type RoutePreference,
  type ScreenTab,
} from '../data/festivalData';
import { ResilientImage } from '../components/ResilientImage';
import { useVisitor } from '../context/VisitorContext';

interface HomeScreenProps {
  onNavigateToDestination: (
    destinationId: string,
    preference?: RoutePreference,
    originId?: string
  ) => void;
  onSelectTab: (tab: ScreenTab) => void;
}

export function HomeScreen({ onNavigateToDestination, onSelectTab }: HomeScreenProps) {
  const [showAllAttractions, setShowAllAttractions] = useState(false);
  const attractionsRef = useRef<HTMLElement>(null);
  const { summary, placesById, apiStatus, apiError, hasHydrated, lastSyncLabel, refreshVisitorData } =
    useVisitor();

  const mergedAttractions = useMemo(() => {
    const base = showAllAttractions ? ALL_ATTRACTIONS : POPULAR_ATTRACTIONS;
    return base.map((item) => {
      const live = placesById[item.id];
      if (!live) return item;
      const crowd = live.crowdPct != null ? Math.round(live.crowdPct) : item.crowdPercent;
      const waitMinutes = Math.max(2, Math.round(crowd * 0.2));
      const waitBadge =
        crowd >= 85
          ? `${crowd}% Busy`
          : crowd >= 65
          ? `${crowd}% Moderate`
          : `${crowd}% Low Wait`;
      return {
        ...item,
        name: live.name,
        crowdPercent: crowd,
        waitMinutes,
        waitBadge,
        waitBadgeTone: (crowd >= 70 ? 'tertiary' : 'secondary') as 'secondary' | 'tertiary',
        accessibleNote: live.accessibilityNote || item.accessibleNote,
      };
    });
  }, [placesById, showAllAttractions]);

  const mergedFacilities = useMemo(
    () =>
      NEARBY_FACILITIES.map((facility) => {
        const live = placesById[facility.id];
        if (!live) return facility;
        const crowdText = live.crowdPct != null ? ` · ${Math.round(live.crowdPct)}% crowd` : '';
        return {
          ...facility,
          name: live.name,
          subtitle: `${live.accessibilityNote}${crowdText} · ${facility.distanceMeters}m away`,
        };
      }),
    [placesById]
  );

  const displayedAttractions = mergedAttractions;

  const handleQuickAction = (action: 'accessible' | 'fastest' | 'attractions' | 'emergency') => {
    if (action === 'accessible') {
      onSelectTab('access');
    } else if (action === 'fastest') {
      onNavigateToDestination('main-stage', 'fastest');
    } else if (action === 'attractions') {
      setShowAllAttractions(true);
      attractionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      onNavigateToDestination('emergency-exit', 'emergency');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Festival Welcome Banner */}
      <section className="relative overflow-hidden rounded-xl bg-surface-container border border-outline-variant/30 p-6 md:p-8 min-h-[190px] flex items-center">
        <div className="absolute inset-0 z-0 opacity-25">
          <ResilientImage
            asset={FESTIVAL_IMAGES.banner}
            className="w-full h-full object-cover"
          />
        </div>
        <div
          className="absolute inset-0 bg-gradient-to-r from-surface-container via-surface-container/90 to-transparent z-10"
          aria-hidden="true"
        />
        <div className="relative z-20 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container/20 border border-primary/30 text-primary text-label-md">
            <span className="material-symbols-outlined text-sm icon-filled">ac_unit</span>
            <span>
              {summary?.simulated ? 'Live Event · Simulated Data' : 'Live Event Active'}
            </span>
          </div>
          <h1 className="text-headline-lg text-on-surface font-bold tracking-tight">
            Winter Wonderland 2025
          </h1>
          <p className="text-body-lg text-on-surface-variant">
            Welcome! Explore live crowd densities, discover popular attractions, and navigate
            accessible paths seamlessly.
          </p>
        </div>
      </section>

      {/* Live Crowd Status & Quick Metrics */}
      <section aria-label="Live festival telemetry" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface-container rounded-xl p-5 border border-outline-variant/30 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-label-md text-on-surface-variant uppercase tracking-wider block">
              Live Crowd Status
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-3 h-3 rounded-full animate-pulse ${
                  summary?.crowdStatus === 'Overload'
                    ? 'bg-error'
                    : summary?.crowdStatus === 'Warning'
                    ? 'bg-tertiary'
                    : 'bg-secondary'
                }`}
              />
              <span className="text-headline-md text-on-surface font-bold tabular-nums">
                {summary
                  ? `${summary.crowdStatus} (${Math.round(summary.overallDensityPct)}%)`
                  : apiStatus === 'error'
                  ? 'Unavailable'
                  : 'Syncing...'}
              </span>
            </div>
            <p className="text-body-sm text-on-surface-variant">
              {summary?.crowdStatusDetail ??
                (apiError ? 'Shared telemetry offline' : 'Fetching simulated festival status')}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container-high text-secondary">
            <span className="material-symbols-outlined text-3xl icon-filled">groups</span>
          </div>
        </div>

        <div className="bg-surface-container rounded-xl p-5 border border-outline-variant/30 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-label-md text-on-surface-variant uppercase tracking-wider block">
              Active Visitors (Simulated)
            </span>
            <div className="text-headline-md text-on-surface font-bold tabular-nums">
              {summary ? summary.activeVisitors.toLocaleString() : '—'}
            </div>
            <p className="text-body-sm text-secondary">
              {summary
                ? `${summary.openZonesCount} open zones · ${lastSyncLabel}`
                : hasHydrated
                ? lastSyncLabel
                : 'Connecting to backend'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-surface-container-high text-primary">
            <span className="material-symbols-outlined text-3xl icon-filled">trending_up</span>
          </div>
        </div>

        <div className="bg-surface-container rounded-xl p-5 border border-outline-variant/30 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-label-md text-on-surface-variant uppercase tracking-wider block">
              Wait Time Avg
            </span>
            <div className="text-headline-md text-on-surface font-bold tabular-nums">
              {summary ? `${summary.averageWaitMinutes} Mins` : '—'}
            </div>
            <p className="text-body-sm text-tertiary">
              {summary
                ? `Simulated estimate · ${summary.simulationLabel}`
                : apiStatus === 'error'
                ? 'Tap retry to reload'
                : 'Calculating plaza wait'}
            </p>
          </div>
          {apiStatus === 'error' ? (
            <button
              type="button"
              onClick={() => void refreshVisitorData()}
              className="px-3 py-2 rounded-xl bg-surface-container-high text-secondary text-label-md font-semibold cursor-pointer"
            >
              Retry
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-surface-container-high text-tertiary">
              <span className="material-symbols-outlined text-3xl icon-filled">schedule</span>
            </div>
          )}
        </div>
      </section>

      {/* Quick Route Planning Action Buttons */}
      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface font-semibold">Quick Route Planning</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => handleQuickAction('accessible')}
            className="flex flex-col items-center justify-center p-4 min-h-[112px] rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-all duration-200 group cursor-pointer"
          >
            <div className="p-3 rounded-xl bg-primary-container/20 text-primary group-hover:scale-110 transition-transform mb-2">
              <span className="material-symbols-outlined text-2xl icon-filled">accessible</span>
            </div>
            <span className="text-body-md font-medium text-on-surface text-center">
              Accessible Path
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('fastest')}
            className="flex flex-col items-center justify-center p-4 min-h-[112px] rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-all duration-200 group cursor-pointer"
          >
            <div className="p-3 rounded-xl bg-secondary-container/20 text-secondary group-hover:scale-110 transition-transform mb-2">
              <span className="material-symbols-outlined text-2xl icon-filled">bolt</span>
            </div>
            <span className="text-body-md font-medium text-on-surface text-center">
              Fastest Route
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('attractions')}
            className="flex flex-col items-center justify-center p-4 min-h-[112px] rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-all duration-200 group cursor-pointer"
          >
            <div className="p-3 rounded-xl bg-tertiary-container/20 text-tertiary group-hover:scale-110 transition-transform mb-2">
              <span className="material-symbols-outlined text-2xl icon-filled">star</span>
            </div>
            <span className="text-body-md font-medium text-on-surface text-center">
              Top Attractions
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('emergency')}
            className="flex flex-col items-center justify-center p-4 min-h-[112px] rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-all duration-200 group cursor-pointer"
          >
            <div className="p-3 rounded-xl bg-surface-container-highest text-on-surface group-hover:scale-110 transition-transform mb-2">
              <span className="material-symbols-outlined text-2xl icon-filled">emergency</span>
            </div>
            <span className="text-body-md font-medium text-on-surface text-center">
              Emergency Exits
            </span>
          </button>
        </div>
      </section>

      {/* Popular Attractions Cards */}
      <section ref={attractionsRef} className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-headline-lg text-on-surface font-semibold tracking-tight">
            Popular Attractions
          </h2>
          <button
            type="button"
            onClick={() => setShowAllAttractions((prev) => !prev)}
            className="text-secondary text-body-md font-medium hover:underline flex items-center gap-1 cursor-pointer min-h-[40px] px-2"
          >
            <span>{showAllAttractions ? 'Show Top 3' : 'View All'}</span>
            <span className="material-symbols-outlined text-sm">
              {showAllAttractions ? 'expand_less' : 'arrow_forward'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayedAttractions.map((item) => {
            const isSecondary = item.waitBadgeTone === 'secondary';
            return (
              <article
                key={item.id}
                className="bg-surface-container rounded-xl overflow-hidden border border-outline-variant/30 flex flex-col group shadow-sm hover:border-secondary/50 transition-colors"
              >
                <div className="h-48 w-full relative overflow-hidden">
                  <ResilientImage
                    asset={item.image}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div
                    className={`absolute top-3 right-3 bg-surface-dim/85 backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 tabular-nums ${
                      isSecondary ? 'text-secondary' : 'text-tertiary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">schedule</span>
                    <span>{item.waitMinutes} min wait</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-headline-md text-on-surface font-semibold">
                        {item.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-label-sm whitespace-nowrap shrink-0 ${
                          isSecondary
                            ? 'bg-secondary-container/20 text-secondary'
                            : 'bg-tertiary-container/20 text-tertiary'
                        }`}
                      >
                        {item.waitBadge}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">{item.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-outline-variant/20 gap-2">
                    <span className="text-xs text-on-surface-variant flex items-center gap-1 truncate">
                      <span className="material-symbols-outlined text-sm shrink-0">
                        location_on
                      </span>
                      <span className="truncate">{item.zone}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateToDestination(item.id, 'optimal')}
                      className="px-3.5 py-2 bg-primary-container text-on-primary-container rounded-lg text-label-md hover:bg-primary hover:text-on-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Navigate
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Nearby Facilities List */}
      <section className="space-y-4">
        <h2 className="text-headline-lg text-on-surface font-semibold tracking-tight">
          Nearby Facilities
        </h2>
        <div className="bg-surface-container rounded-xl border border-outline-variant/30 divide-y divide-outline-variant/20 overflow-hidden shadow-sm">
          {mergedFacilities.map((facility) => (
            <div
              key={facility.id}
              className="p-4 flex items-center justify-between gap-4 hover:bg-surface-container-high transition-colors"
            >
              <div className="flex items-center space-x-4 min-w-0">
                <div
                  className={`p-3 rounded-xl bg-surface-container-highest shrink-0 ${
                    facility.tone === 'secondary' ? 'text-secondary' : 'text-tertiary'
                  }`}
                >
                  <span className="material-symbols-outlined text-2xl icon-filled">
                    {facility.icon}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-headline-sm text-on-surface font-medium truncate">
                    {facility.name}
                  </h3>
                  <p className="text-body-sm text-on-surface-variant truncate">
                    {facility.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToDestination(facility.id, 'accessible')}
                aria-label={`Get directions to ${facility.name}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-surface-container-highest text-primary hover:bg-primary-container hover:text-on-primary-container transition-colors shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined">directions</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
