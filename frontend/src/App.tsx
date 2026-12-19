/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AppShell } from "./components/AppShell";
import { FestiSenseProvider, useFestiSense } from "./context/FestiSenseContext";
import { AIFestivalAgent } from "./pages/AIFestivalAgent";
import { AnalyticsReports } from "./pages/AnalyticsReports";
import { CrowdPrediction } from "./pages/CrowdPrediction";
import { IncidentManagement } from "./pages/IncidentManagement";
import { LiveCrowdMap } from "./pages/LiveCrowdMap";
import { NotificationsCenter } from "./pages/NotificationsCenter";
import { OverviewDashboard } from "./pages/OverviewDashboard";
import { SettingsConfiguration } from "./pages/SettingsConfiguration";
import { SmartRoutePlanner } from "./pages/SmartRoutePlanner";

function ActiveView() {
  const { activePage } = useFestiSense();

  switch (activePage) {
    case "overview":
      return <OverviewDashboard />;
    case "map":
      return <LiveCrowdMap />;
    case "prediction":
      return <CrowdPrediction />;
    case "routes":
      return <SmartRoutePlanner />;
    case "agent":
      return <AIFestivalAgent />;
    case "incidents":
      return <IncidentManagement />;
    case "analytics":
      return <AnalyticsReports />;
    case "notifications":
      return <NotificationsCenter />;
    case "settings":
      return <SettingsConfiguration />;
    default:
      return <OverviewDashboard />;
  }
}

export default function App() {
  return (
    <FestiSenseProvider>
      <AppShell>
        <ActiveView />
      </AppShell>
    </FestiSenseProvider>
  );
}
