/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import { AppHeader, BottomNavBar, SideDrawer } from './components/AppShell';
import { VisitorProvider } from './context/VisitorContext';
import { HomeScreen } from './screens/HomeScreen';
import { NavigationScreen } from './screens/NavigationScreen';
import { AccessibilityScreen } from './screens/AccessibilityScreen';
import { AIGuideScreen } from './screens/AIGuideScreen';
import type { RoutePreference, ScreenTab } from './data/festivalData';

function VisitorAppShell() {
  const [activeTab, setActiveTab] = useState<ScreenTab>('home');
  const [selectedOriginId, setSelectedOriginId] = useState<string>('gate-a');
  const [selectedDestinationId, setSelectedDestinationId] = useState<string>('sunset-stage');
  const [routePreference, setRoutePreference] = useState<RoutePreference>('optimal');
  const [accessibilityMode, setAccessibilityMode] = useState<boolean>(false);
  const [audioCues, setAudioCues] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const handleNavigateToDestination = (
    destinationId: string,
    preference: RoutePreference = accessibilityMode ? 'accessible' : 'optimal',
    originId?: string
  ) => {
    if (originId) {
      setSelectedOriginId(originId);
    }
    setSelectedDestinationId(destinationId);
    setRoutePreference(preference);
    setActiveTab('navigate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: ScreenTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleAccessibility = () => {
    setAccessibilityMode((prev) => {
      const next = !prev;
      if (next) {
        setRoutePreference('accessible');
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <AppHeader
        activeTab={activeTab}
        accessibilityMode={accessibilityMode}
        onSelectTab={handleSelectTab}
        onToggleAccessibility={handleToggleAccessibility}
        onOpenDrawer={() => setDrawerOpen(true)}
      />

      <main className="flex-1 flex flex-col pb-24 md:pb-6">
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateToDestination={handleNavigateToDestination}
            onSelectTab={handleSelectTab}
          />
        )}
        {activeTab === 'navigate' && (
          <NavigationScreen
            selectedOriginId={selectedOriginId}
            selectedDestinationId={selectedDestinationId}
            routePreference={routePreference}
            accessibilityMode={accessibilityMode}
            audioCues={audioCues}
            onSelectOrigin={setSelectedOriginId}
            onSelectDestination={setSelectedDestinationId}
            onChangePreference={setRoutePreference}
            onToggleAudioCues={() => setAudioCues((prev) => !prev)}
          />
        )}
        {activeTab === 'access' && (
          <AccessibilityScreen
            audioCues={audioCues}
            onToggleAudioCues={() => setAudioCues((prev) => !prev)}
            onNavigateToDestination={handleNavigateToDestination}
          />
        )}
        {activeTab === 'ai-guide' && (
          <AIGuideScreen
            accessibilityMode={accessibilityMode}
            onNavigateToDestination={handleNavigateToDestination}
            onSelectTab={handleSelectTab}
          />
        )}
      </main>

      <BottomNavBar activeTab={activeTab} onSelectTab={handleSelectTab} />

      <SideDrawer
        open={drawerOpen}
        activeTab={activeTab}
        accessibilityMode={accessibilityMode}
        audioCues={audioCues}
        onClose={() => setDrawerOpen(false)}
        onSelectTab={handleSelectTab}
        onToggleAccessibility={handleToggleAccessibility}
        onToggleAudioCues={() => setAudioCues((prev) => !prev)}
      />
    </div>
  );
}

export default function App() {
  return (
    <VisitorProvider>
      <VisitorAppShell />
    </VisitorProvider>
  );
}
