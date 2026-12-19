import React, { useState } from "react";
import {
  AlertTriangle,
  Bot,
  Calendar,
  Edit3,
  Info,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Server,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";

export function SettingsConfiguration() {
  const {
    zones,
    addZone,
    updateZone,
    toggleZoneDiversion,
    draftSettings,
    setDraftSettings,
    saveSettings,
    discardSettings,
    hasUnsavedSettings,
    operators,
    inviteOperator,
    toggleOperatorStatus,
    lastSyncLabel,
    apiStatus,
    triggerManualSync,
  } = useFestiSense();

  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editingZoneForm, setEditingZoneForm] = useState<{
    name: string;
    description: string;
    capacity: number;
  }>({ name: "", description: "", capacity: 5000 });
  const [showAddZone, setShowAddZone] = useState(false);
  const [newZoneForm, setNewZoneForm] = useState({
    name: "",
    code: "NZ-06",
    description: "",
    capacity: 4000,
  });
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: "",
    role: "Sector Supervisor",
    sector: "North Pole Zone",
  });

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZoneForm.name.trim()) return;
    addZone({
      code: newZoneForm.code,
      name: newZoneForm.name,
      shortName: newZoneForm.name.split(" ").slice(0, 2).join(" "),
      description: newZoneForm.description || "Operational festival sector",
      occupancy: Math.round(newZoneForm.capacity * 0.35),
      capacity: newZoneForm.capacity,
      predicted30mPct: 42,
      flowRatePerMin: 18,
      dwellTimeMins: 28,
      totalFootfall: 2100,
      sensorId: `Sensor ${newZoneForm.code}`,
      aiRecommendation: "Monitoring nominal capacity levels.",
      aiActionLabel: "Normal",
      mapPosition: { xPct: 50, yPct: 35 },
    });
    setNewZoneForm({ name: "", code: "NZ-06", description: "", capacity: 4000 });
    setShowAddZone(false);
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.name.trim()) return;
    inviteOperator(inviteForm.name, inviteForm.role, inviteForm.sector);
    setInviteForm({ name: "", role: "Sector Supervisor", sector: "North Pole Zone" });
    setShowInviteModal(false);
  };

  return (
    <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto space-y-7">
      {/* Page Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] lg:text-[32px] font-semibold text-[#dce2f8] tracking-tight">
            Settings & Configuration
          </h1>
          <p className="text-[14px] text-[#c3c6d7] mt-1">
            Manage festival parameters, operational thresholds, AI agent behavior, and team access.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={discardSettings}
            className="px-4 py-2 rounded-xl border border-[#434655] hover:bg-[#232a3a] text-[#dce2f8] text-[13px] font-medium cursor-pointer"
          >
            Discard Changes
          </button>
          <button
            type="button"
            onClick={saveSettings}
            className="px-5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] text-[13px] font-semibold cursor-pointer"
          >
            Save Changes
          </button>
        </div>
      </div>

      {/* Section Jump Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#434655]">
        {[
          { href: "#event-config", label: "Event Configuration" },
          { href: "#zone-management", label: "Zone Management" },
          { href: "#alert-config", label: "Alert Configuration" },
          { href: "#ai-config", label: "AI Agent Configuration" },
          { href: "#user-access", label: "User & Access" },
          { href: "#system-info", label: "System Information" },
        ].map((tab) => (
          <a
            key={tab.href}
            href={tab.href}
            className="px-3.5 py-2 rounded-xl bg-[#191f2f] hover:bg-[#232a3a] text-[#dce2f8] text-[12px] font-medium whitespace-nowrap border border-[#434655]"
          >
            {tab.label}
          </a>
        ))}
      </div>

      {/* 1. Event Configuration */}
      <section
        id="event-config"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">Event Configuration</h2>
          </div>
          <span className="text-[12px] text-[#c3c6d7]">Core Parameters</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label className="text-[12px] text-[#c3c6d7] block">Event Name</label>
            <input
              type="text"
              value={draftSettings.eventName}
              onChange={(e) =>
                setDraftSettings((s) => ({
                  ...s,
                  eventName: e.target.value,
                  eventZoneTitle: `${e.target.value} - North Pole Zone`,
                }))
              }
              className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 text-[14px] text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] text-[#c3c6d7] block">Event Date</label>
            <input
              type="date"
              value={draftSettings.eventDate}
              onChange={(e) =>
                setDraftSettings((s) => ({ ...s, eventDate: e.target.value }))
              }
              className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 text-[14px] text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[12px] text-[#c3c6d7] block">Opening Time</label>
              <input
                type="time"
                value={draftSettings.openingTime}
                onChange={(e) =>
                  setDraftSettings((s) => ({ ...s, openingTime: e.target.value }))
                }
                className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 text-[14px] text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[#c3c6d7] block">Closing Time</label>
              <input
                type="time"
                value={draftSettings.closingTime}
                onChange={(e) =>
                  setDraftSettings((s) => ({ ...s, closingTime: e.target.value }))
                }
                className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 text-[14px] text-[#dce2f8] focus:outline-none focus:border-[#4cd7f6]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[12px] text-[#c3c6d7] block">Total Venue Capacity</label>
            <div className="relative">
              <input
                type="number"
                value={draftSettings.totalVenueCapacity}
                onChange={(e) =>
                  setDraftSettings((s) => ({
                    ...s,
                    totalVenueCapacity: Number(e.target.value) || 0,
                  }))
                }
                className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 pr-24 text-[14px] text-[#dce2f8] tabular-nums focus:outline-none focus:border-[#4cd7f6]"
              />
              <span className="absolute right-3.5 top-2.5 text-[12px] text-[#8d90a0]">
                Attendees
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Zone Management */}
      <section
        id="zone-management"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <MapIcon className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">Zone Management</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAddZone(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb]/20 text-[#b4c5ff] border border-[#b4c5ff]/35 hover:bg-[#2563eb]/30 text-[12px] font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Zone</span>
          </button>
        </div>

        <div className="space-y-3">
          {zones.map((zone) => {
            const isEditing = editingZoneId === zone.id;
            return (
              <div
                key={zone.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 bg-[#191f2f] rounded-xl border border-[#434655]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[15px] font-semibold text-[#dce2f8]">{zone.name}</h3>
                    {zone.diversionActive && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#4cd7f6]/15 text-[#4cd7f6] border border-[#4cd7f6]/30">
                        Diversion Active
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-[#c3c6d7] mt-0.5">{zone.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label="Edit zone name"
                        value={editingZoneForm.name}
                        onChange={(e) =>
                          setEditingZoneForm((f) => ({ ...f, name: e.target.value }))
                        }
                        className="w-44 bg-[#151b2b] border border-[#434655] rounded-lg px-2.5 py-1 text-[13px] text-[#dce2f8]"
                      />
                      <input
                        type="text"
                        aria-label="Edit zone description"
                        value={editingZoneForm.description}
                        onChange={(e) =>
                          setEditingZoneForm((f) => ({ ...f, description: e.target.value }))
                        }
                        className="w-52 bg-[#151b2b] border border-[#434655] rounded-lg px-2.5 py-1 text-[13px] text-[#dce2f8]"
                      />
                      <input
                        type="number"
                        aria-label="Edit zone capacity"
                        min={100}
                        value={editingZoneForm.capacity}
                        onChange={(e) =>
                          setEditingZoneForm((f) => ({
                            ...f,
                            capacity: Math.max(100, Number(e.target.value) || 100),
                          }))
                        }
                        className="w-24 bg-[#151b2b] border border-[#4cd7f6] rounded-lg px-2.5 py-1 text-[13px] text-[#dce2f8] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void updateZone(zone.id, {
                            name: editingZoneForm.name.trim() || zone.name,
                            description: editingZoneForm.description.trim() || zone.description,
                            capacity: Math.max(100, editingZoneForm.capacity),
                          });
                          setEditingZoneId(null);
                        }}
                        className="px-3 py-1 bg-[#2563eb] text-[#eeefff] rounded-lg text-[12px] font-medium cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingZoneId(null)}
                        className="px-2.5 py-1 bg-[#232a3a] text-[#c3c6d7] rounded-lg text-[12px] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void toggleZoneDiversion(zone.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                          zone.diversionActive
                            ? "bg-[#93000a]/30 text-[#ffb4ab] border-[#ffb4ab]/35 hover:bg-[#93000a]/50"
                            : "bg-[#151b2b] text-[#c3c6d7] border-[#434655] hover:text-[#dce2f8]"
                        }`}
                      >
                        {zone.diversionActive ? "Deactivate Diversion" : "Activate Diversion"}
                      </button>
                      <span className="text-[12px] font-medium text-[#4cd7f6] tabular-nums">
                        Max Capacity: {zone.capacity.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingZoneId(zone.id);
                          setEditingZoneForm({
                            name: zone.name,
                            description: zone.description,
                            capacity: zone.capacity,
                          });
                        }}
                        aria-label={`Edit zone ${zone.name}`}
                        className="p-2 rounded-lg hover:bg-[#2e3545] text-[#c3c6d7] hover:text-[#dce2f8] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Alert Configuration */}
      <section
        id="alert-config"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">
              Alert Configuration & Thresholds
            </h2>
          </div>
          <span className="text-[12px] text-[#c3c6d7]">Safety Limits</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-[13px]">
                <label className="text-[#c3c6d7]">Crowd Warning Threshold</label>
                <span className="text-[#b4c5ff] font-semibold tabular-nums">
                  {draftSettings.warningThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={90}
                value={draftSettings.warningThreshold}
                onChange={(e) =>
                  setDraftSettings((s) => ({
                    ...s,
                    warningThreshold: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#2563eb] cursor-pointer"
              />
              <p className="text-[12px] text-[#8d90a0]">
                Triggers advisory warnings across operator consoles.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center text-[13px]">
                <label className="text-[#c3c6d7]">Critical Occupancy Threshold</label>
                <span className="text-[#ffb4ab] font-semibold tabular-nums">
                  {draftSettings.criticalThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={100}
                value={draftSettings.criticalThreshold}
                onChange={(e) =>
                  setDraftSettings((s) => ({
                    ...s,
                    criticalThreshold: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#ffb4ab] cursor-pointer"
              />
              <p className="text-[12px] text-[#8d90a0]">
                Triggers priority alerts and automated gate throttling.
              </p>
            </div>
          </div>

          <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] space-y-3">
            <h3 className="text-[15px] font-semibold text-[#dce2f8]">Notification Channels</h3>
            {(
              [
                {
                  key: "smsBroadcast",
                  label: "SMS Broadcast",
                  desc: "Send urgent alerts to floor crew mobile devices",
                },
                {
                  key: "emailDispatch",
                  label: "Email Dispatch",
                  desc: "Executive summary & incident reports",
                },
                {
                  key: "webhookIntegration",
                  label: "Webhook Integration",
                  desc: "Real-time JSON payload push to security endpoint",
                },
                {
                  key: "auditoryAlarm",
                  label: "Auditory Console Alarm",
                  desc: "Play chime on critical occupancy breaches",
                },
              ] as const
            ).map((ch) => (
              <label
                key={ch.key}
                className="flex items-center justify-between py-2 border-b border-[#434655]/50 last:border-none cursor-pointer"
              >
                <div>
                  <p className="text-[13px] font-medium text-[#dce2f8]">{ch.label}</p>
                  <p className="text-[12px] text-[#c3c6d7]">{ch.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={draftSettings.channels[ch.key]}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      channels: { ...s.channels, [ch.key]: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-[#2563eb] rounded cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* 4. AI Agent Configuration */}
      <section
        id="ai-config"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">
              AI Festival Agent Configuration
            </h2>
          </div>
          <span className="text-[12px] text-[#4cd7f6] font-medium">Active & Connected</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[12px] text-[#c3c6d7] block">Prediction Interval</label>
              <select
                value={draftSettings.predictionInterval}
                onChange={(e) =>
                  setDraftSettings((s) => ({
                    ...s,
                    predictionInterval: e.target.value as "5m" | "15m" | "30m",
                  }))
                }
                className="w-full bg-[#191f2f] border border-[#434655] rounded-xl px-4 py-2.5 text-[13px] text-[#dce2f8]"
              >
                <option value="5m">5 Minutes (High Precision)</option>
                <option value="15m">15 Minutes (Standard Recommended)</option>
                <option value="30m">30 Minutes (Low Bandwidth)</option>
              </select>
            </div>

            <label className="block p-4 bg-[#191f2f] rounded-xl border border-[#434655] cursor-pointer">
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-[#dce2f8]">
                  Autonomous Intervention Mode
                </span>
                <input
                  type="checkbox"
                  checked={draftSettings.autonomousMode}
                  onChange={(e) =>
                    setDraftSettings((s) => ({ ...s, autonomousMode: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#2563eb]"
                />
              </div>
              <p className="text-[12px] text-[#c3c6d7] mt-1.5">
                Allows AI agent to propose automated announcements and digital signage rerouting.
              </p>
            </label>
          </div>

          <div className="bg-[#191f2f] p-5 rounded-xl border border-[#434655] space-y-3">
            <h3 className="text-[15px] font-semibold text-[#dce2f8]">
              Enabled Recommendation Categories
            </h3>
            {(
              [
                { key: "crowdDiversion", label: "Crowd Diversion Protocols" },
                { key: "routeOptimization", label: "Route Optimization & Flow Balancing" },
                { key: "emergencyEvacuation", label: "Emergency Evacuation Routing" },
              ] as const
            ).map((cat) => (
              <label
                key={cat.key}
                className="flex items-center justify-between py-2 border-b border-[#434655]/50 last:border-none cursor-pointer"
              >
                <span className="text-[13px] text-[#dce2f8]">{cat.label}</span>
                <input
                  type="checkbox"
                  checked={draftSettings.recommendationCategories[cat.key]}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      recommendationCategories: {
                        ...s.recommendationCategories,
                        [cat.key]: e.target.checked,
                      },
                    }))
                  }
                  className="w-4 h-4 accent-[#2563eb]"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* 5. User & Access Management */}
      <section
        id="user-access"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">
              User & Access Management
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb]/20 text-[#b4c5ff] border border-[#b4c5ff]/35 hover:bg-[#2563eb]/30 text-[12px] font-medium cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite Member</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#434655] text-[12px] text-[#c3c6d7]">
                <th className="py-3 px-4 font-medium">Operator Name</th>
                <th className="py-3 px-4 font-medium">Role / Permissions</th>
                <th className="py-3 px-4 font-medium">Assigned Sector</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#434655]/50 text-[13px]">
              {operators.map((op) => (
                <tr key={op.id} className="hover:bg-[#191f2f] transition-colors">
                  <td className="py-3 px-4 flex items-center gap-3">
                    <img
                      src={op.avatar}
                      alt={op.name}
                      className="w-8 h-8 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-semibold text-[#dce2f8]">{op.name}</span>
                  </td>
                  <td className="py-3 px-4 text-[#b4c5ff]">{op.role}</td>
                  <td className="py-3 px-4 text-[#c3c6d7]">{op.sector}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-[12px] font-medium ${
                        op.status === "Active Now" ? "text-[#4cd7f6]" : "text-[#8d90a0]"
                      }`}
                    >
                      {op.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleOperatorStatus(op.id)}
                      className="text-[12px] text-[#c3c6d7] hover:text-[#dce2f8] underline cursor-pointer"
                    >
                      Toggle Shift
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 6. System Information */}
      <section
        id="system-info"
        className="bg-[#151b2b] border border-[#434655] rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-[#b4c5ff]" />
            <h2 className="text-[18px] font-semibold text-[#dce2f8]">
              System Information & Integrations
            </h2>
          </div>
          <button
            type="button"
            onClick={triggerManualSync}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#191f2f] hover:bg-[#232a3a] border border-[#434655] text-[#dce2f8] text-[12px] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Manual Sync</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-[#191f2f] rounded-xl border border-[#434655]">
            <p className="text-[12px] text-[#c3c6d7]">AI Intelligence Engine</p>
            <p className="text-[15px] font-semibold text-[#4cd7f6] mt-1">
              Connected (Server Proxy)
            </p>
          </div>
          <div className="p-4 bg-[#191f2f] rounded-xl border border-[#434655]">
            <p className="text-[12px] text-[#c3c6d7]">Shared Backend API</p>
            <p
              className={`text-[15px] font-semibold mt-1 ${
                apiStatus === "error" ? "text-[#ffb4ab]" : "text-[#4cd7f6]"
              }`}
            >
              {apiStatus === "error" ? "Disconnected (Retry Available)" : "Simulated API v1"}
            </p>
          </div>
          <div className="p-4 bg-[#191f2f] rounded-xl border border-[#434655]">
            <p className="text-[12px] text-[#c3c6d7]">State Synchronization</p>
            <p className="text-[15px] font-semibold text-[#4cd7f6] mt-1">{lastSyncLabel}</p>
          </div>
        </div>
      </section>

      {/* Unsaved Changes Bottom Bar */}
      {hasUnsavedSettings && (
        <div className="sticky bottom-3 z-20 bg-[#191f2f]/95 backdrop-blur-md border border-[#b4c5ff]/40 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl">
          <div className="flex items-center gap-2 text-[#c3c6d7] text-[13px]">
            <Info className="w-4 h-4 text-[#b4c5ff]" />
            <span>Unsaved changes will apply immediately upon clicking Save Changes.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={discardSettings}
              className="px-4 py-1.5 rounded-lg border border-[#434655] hover:bg-[#232a3a] text-[#dce2f8] text-[12px] cursor-pointer"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={saveSettings}
              className="px-4 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] text-[12px] font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>
      )}

      {/* Add Zone Modal */}
      {showAddZone && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#191f2f] border border-[#434655] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-[#dce2f8]">Add Festival Zone</h3>
              <button
                type="button"
                onClick={() => setShowAddZone(false)}
                className="text-[#c3c6d7] hover:text-[#dce2f8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddZone} className="space-y-3">
              <div>
                <label className="text-[12px] text-[#c3c6d7] block mb-1">Zone Name</label>
                <input
                  required
                  type="text"
                  value={newZoneForm.name}
                  onChange={(e) => setNewZoneForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Northern Lights Pavilion"
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] text-[#c3c6d7] block mb-1">Zone Code</label>
                  <input
                    required
                    type="text"
                    value={newZoneForm.code}
                    onChange={(e) => setNewZoneForm((f) => ({ ...f, code: e.target.value }))}
                    className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-[#c3c6d7] block mb-1">Max Capacity</label>
                  <input
                    required
                    type="number"
                    min={100}
                    value={newZoneForm.capacity}
                    onChange={(e) =>
                      setNewZoneForm((f) => ({ ...f, capacity: Number(e.target.value) || 100 }))
                    }
                    className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                  />
                </div>
              </div>
              <div>
                <label className="text-[12px] text-[#c3c6d7] block mb-1">Description</label>
                <input
                  type="text"
                  value={newZoneForm.description}
                  onChange={(e) =>
                    setNewZoneForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Zone attractions and corridors"
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddZone(false)}
                  className="px-4 py-2 rounded-xl border border-[#434655] text-[13px] text-[#dce2f8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] text-[#eeefff] text-[13px] font-semibold"
                >
                  Create Zone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Operator Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#191f2f] border border-[#434655] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold text-[#dce2f8]">Invite Operator</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-[#c3c6d7] hover:text-[#dce2f8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="space-y-3">
              <div>
                <label className="text-[12px] text-[#c3c6d7] block mb-1">Operator Name</label>
                <input
                  required
                  type="text"
                  value={inviteForm.name}
                  onChange={(e) => setInviteForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. K. Diaz"
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div>
                <label className="text-[12px] text-[#c3c6d7] block mb-1">Role</label>
                <input
                  required
                  type="text"
                  value={inviteForm.role}
                  onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value }))}
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div>
                <label className="text-[12px] text-[#c3c6d7] block mb-1">Assigned Sector</label>
                <input
                  required
                  type="text"
                  value={inviteForm.sector}
                  onChange={(e) => setInviteForm((f) => ({ ...f, sector: e.target.value }))}
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#434655] text-[13px] text-[#dce2f8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] text-[#eeefff] text-[13px] font-semibold"
                >
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
