import type { ScreenTab } from '../data/festivalData';
import { useVisitor } from '../context/VisitorContext';

interface AppHeaderProps {
  activeTab: ScreenTab;
  accessibilityMode: boolean;
  onSelectTab: (tab: ScreenTab) => void;
  onToggleAccessibility: () => void;
  onOpenDrawer: () => void;
}

const NAV_ITEMS: { id: ScreenTab; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'navigate', label: 'Navigate', icon: 'map' },
  { id: 'access', label: 'Access', icon: 'accessible' },
  { id: 'ai-guide', label: 'AI Guide', icon: 'smart_toy' },
];

export function AppHeader({
  activeTab,
  accessibilityMode,
  onSelectTab,
  onToggleAccessibility,
  onOpenDrawer,
}: AppHeaderProps) {
  const { apiStatus, apiError, hasHydrated, lastSyncLabel, isSimulatedData, refreshVisitorData } =
    useVisitor();

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-outline-variant/20 text-primary shadow-sm">
        <div className="max-w-7xl mx-auto flex justify-between items-center w-full px-4 md:px-8 h-16 gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenDrawer}
              aria-label="Open navigation menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-on-surface hover:bg-surface-variant transition-colors duration-200 active:scale-95 cursor-pointer"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="text-headline-md font-display font-extrabold text-on-surface tracking-tight whitespace-nowrap shrink-0 cursor-pointer hover:text-secondary transition-colors"
            >
              FestiSense
            </button>
            {isSimulatedData && (
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-surface-container-high border border-secondary/35 text-secondary text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap">
                Simulated
              </span>
            )}
          </div>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-2 lg:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-body-md font-medium whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-secondary-container text-on-secondary-container font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    isActive ? 'icon-filled' : 'icon-outline'
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'ai-guide' ? (
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-high text-secondary text-label-md whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
              <span>AI Core Online</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onToggleAccessibility}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                accessibilityMode || activeTab === 'access'
                  ? 'bg-secondary-container text-on-secondary-container font-semibold'
                  : 'bg-surface-container text-secondary hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-sm icon-filled">
                accessible
              </span>
              <span>
                {activeTab === 'access' ? 'Accessibility Mode' : 'Accessible'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshVisitorData()}
            disabled={apiStatus === 'loading' || apiStatus === 'refreshing'}
            title={lastSyncLabel}
            aria-label="Refresh simulated festival telemetry"
            className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-on-surface-variant hover:text-secondary hover:bg-surface-container-high transition-colors cursor-pointer disabled:opacity-50"
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                apiStatus === 'loading' || apiStatus === 'refreshing' ? 'animate-spin' : ''
              }`}
            >
              sync
            </span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('access')}
            aria-label="Open Accessibility Command Center"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors duration-200 cursor-pointer ${
              activeTab === 'access'
                ? 'bg-surface-container-high text-secondary'
                : 'text-on-surface hover:bg-surface-variant'
            }`}
          >
            <span
              className={`material-symbols-outlined ${
                activeTab === 'access' || accessibilityMode ? 'icon-filled text-secondary' : ''
              }`}
            >
              accessibility
            </span>
          </button>
        </div>
      </div>
    </header>
      {apiStatus === 'loading' && !hasHydrated && (
        <div className="bg-surface-container-low border-b border-outline-variant/25 px-4 md:px-8 py-2 text-label-sm text-on-surface-variant flex items-center justify-between gap-3">
          <span>Loading live simulated festival telemetry...</span>
          <span className="text-secondary font-medium">Simulated API</span>
        </div>
      )}
      {apiStatus === 'error' && apiError && (
        <div
          role="alert"
          className="bg-error-container/40 border-b border-error/40 px-4 md:px-8 py-2.5 text-label-md text-on-error-container flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            Live sync unavailable: {apiError}
            {hasHydrated ? ' Showing last synced values.' : ''}
          </span>
          <button
            type="button"
            onClick={() => void refreshVisitorData()}
            className="px-3 py-1 rounded-lg bg-error text-on-error font-semibold text-label-sm cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
    </>
  );
}

interface BottomNavBarProps {
  activeTab: ScreenTab;
  onSelectTab: (tab: ScreenTab) => void;
}

export function BottomNavBar({ activeTab, onSelectTab }: BottomNavBarProps) {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 left-0 w-full z-50 md:hidden grid grid-cols-4 items-center px-2 py-2 bg-surface-container/95 backdrop-blur-md border-t border-outline-variant/25 shadow-md"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl p-2 transition-all duration-200 active:scale-95 cursor-pointer ${
              isActive
                ? 'bg-secondary-container text-on-secondary-container'
                : 'text-on-surface-variant hover:text-secondary'
            }`}
          >
            <span
              className={`material-symbols-outlined text-xl ${
                isActive ? 'icon-filled' : 'icon-outline'
              }`}
            >
              {item.icon}
            </span>
            <span
              className={`text-label-sm mt-1 whitespace-nowrap ${
                isActive ? 'font-bold' : ''
              }`}
            >
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

interface SideDrawerProps {
  open: boolean;
  activeTab: ScreenTab;
  accessibilityMode: boolean;
  audioCues: boolean;
  onClose: () => void;
  onSelectTab: (tab: ScreenTab) => void;
  onToggleAccessibility: () => void;
  onToggleAudioCues: () => void;
}

export function SideDrawer({
  open,
  activeTab,
  accessibilityMode,
  audioCues,
  onClose,
  onSelectTab,
  onToggleAccessibility,
  onToggleAudioCues,
}: SideDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Festival navigation drawer"
        className="relative z-10 w-80 max-w-[85vw] bg-surface-container-low border-r border-outline-variant/30 h-full flex flex-col justify-between p-6 shadow-2xl"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-headline-md font-display font-extrabold text-on-surface">
                FestiSense
              </div>
              <div className="text-label-sm text-secondary">
                Winter Wonderland 2025
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-body-md font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-secondary-container text-on-secondary-container font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined ${
                      isActive ? 'icon-filled' : 'icon-outline'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-outline-variant/25 space-y-3">
            <div className="text-label-sm text-on-surface-variant uppercase tracking-wider">
              Visitor Preferences
            </div>
            <button
              type="button"
              onClick={onToggleAccessibility}
              className="w-full flex items-center justify-between p-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-secondary icon-filled">
                  accessible
                </span>
                <span className="text-body-md text-on-surface">
                  Step-Free Routing
                </span>
              </div>
              <span
                className={`text-label-sm px-2 py-0.5 rounded font-semibold ${
                  accessibilityMode
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-highest text-on-surface-variant'
                }`}
              >
                {accessibilityMode ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleAudioCues}
              className="w-full flex items-center justify-between p-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/30 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-tertiary icon-filled">
                  volume_up
                </span>
                <span className="text-body-md text-on-surface">
                  Voice Turn Cues
                </span>
              </div>
              <span
                className={`text-label-sm px-2 py-0.5 rounded font-semibold ${
                  audioCues
                    ? 'bg-tertiary-container text-on-tertiary-container'
                    : 'bg-surface-container-highest text-on-surface-variant'
                }`}
              >
                {audioCues ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/25 space-y-1">
          <div className="text-label-md text-on-surface font-semibold">
            Park Hours Today
          </div>
          <div className="text-body-sm text-on-surface-variant tabular-nums">
            10:00 AM – 11:30 PM · All 14 lifts active
          </div>
        </div>
      </aside>
    </div>
  );
}
