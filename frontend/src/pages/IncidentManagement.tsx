import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Filter,
  MapPin,
  PlusCircle,
  RefreshCw,
  TrendingUp,
  User,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { IncidentPriority, IncidentStatus } from "../types/festisense";

const STAFF_ROSTER = [
  "Lead Ops S. Vance",
  "Officer J. Miller",
  "Medic Team Alpha",
  "Tech Team B",
  "Crowd Marshal K. Diaz",
];

export function IncidentManagement() {
  const {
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
    zones,
  } = useFestiSense();

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortByPriority, setSortByPriority] = useState<boolean>(false);
  const [showNewModal, setShowNewModal] = useState<boolean>(false);
  const [assignMenuOpen, setAssignMenuOpen] = useState<boolean>(false);
  const [noteDraft, setNoteDraft] = useState<string>("");
  const [timelineDraft, setTimelineDraft] = useState<string>("");
  const [savingNote, setSavingNote] = useState<boolean>(false);
  const [addingTimeline, setAddingTimeline] = useState<boolean>(false);
  const [newForm, setNewForm] = useState({
    type: "Crowd congestion",
    zone: zones[0]?.shortName || "Main Entrance",
    priority: "High" as IncidentPriority,
    assignedStaff: STAFF_ROSTER[0],
    description: "",
  });

  const filteredIncidents = useMemo(() => {
    const list =
      statusFilter === "all"
        ? incidents
        : incidents.filter((inc) => inc.status === statusFilter);

    if (!sortByPriority) return list;
    const rank: Record<IncidentPriority, number> = {
      Critical: 0,
      High: 1,
      Medium: 2,
      Low: 3,
    };
    return [...list].sort((a, b) => rank[a.priority] - rank[b.priority]);
  }, [incidents, statusFilter, sortByPriority]);

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0],
    [incidents, selectedIncidentId]
  );

  useEffect(() => {
    setNoteDraft(selectedIncident?.resolutionNotes ?? "");
    setTimelineDraft("");
  }, [selectedIncident?.id, selectedIncident?.resolutionNotes]);

  const openCount = incidents.filter((i) => i.status !== "Resolved").length;
  const highPriorityCount = incidents.filter(
    (i) => (i.priority === "Critical" || i.priority === "High") && i.status !== "Resolved"
  ).length;
  const resolvedCount = incidents.filter((i) => i.status === "Resolved").length;
  const closureRate =
    incidents.length > 0 ? ((resolvedCount / incidents.length) * 100).toFixed(1) : "0.0";

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.description.trim()) return;
    createIncident(newForm);
    setNewForm({
      type: "Crowd congestion",
      zone: zones[0]?.shortName || "Main Entrance",
      priority: "High",
      assignedStaff: STAFF_ROSTER[0],
      description: "",
    });
    setShowNewModal(false);
  };

  const nextStatus = (current: IncidentStatus): IncidentStatus | null => {
    if (current === "Active") return "In Progress";
    if (current === "In Progress") return "Dispatched";
    if (current === "Dispatched") return "Resolved";
    return null;
  };

  return (
    <main className="flex-1 p-5 lg:p-6 grid grid-cols-1 xl:grid-cols-3 gap-6 max-w-[1600px] w-full mx-auto">
      {/* Left 2 Columns */}
      <div className="xl:col-span-2 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-semibold text-[#dce2f8]">Incident Operations</h1>
            <p className="text-[13px] text-[#c3c6d7] mt-0.5">
              Real-time emergency monitoring and security dispatch center
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="flex items-center justify-center gap-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] px-4 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Report New Incident</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#151b2b] border border-[#434655] p-4 rounded-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[12px] font-medium">Total Incidents</span>
              <ClipboardList className="w-4 h-4 text-[#b4c5ff]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold text-[#dce2f8] tabular-nums">
                {incidents.length}
              </span>
              <span className="text-[11px] text-[#4cd7f6]">Logged</span>
            </div>
          </div>

          <div className="bg-[#151b2b] border border-[#434655] p-4 rounded-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[12px] font-medium">Open Incidents</span>
              <AlertTriangle className="w-4 h-4 text-amber-300" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold text-amber-300 tabular-nums">
                {openCount}
              </span>
              <span className="text-[11px] text-[#c3c6d7]">Requires action</span>
            </div>
          </div>

          <div className="bg-[#151b2b] border border-[#434655] p-4 rounded-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[12px] font-medium">High Priority</span>
              <Zap className="w-4 h-4 text-[#ffb4ab]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold text-[#ffb4ab] tabular-nums">
                {highPriorityCount}
              </span>
              <span className="text-[11px] text-[#ffb4ab]">Critical / High</span>
            </div>
          </div>

          <div className="bg-[#151b2b] border border-[#434655] p-4 rounded-xl flex flex-col justify-between">
            <div className="flex items-center justify-between text-[#c3c6d7]">
              <span className="text-[12px] font-medium">Resolved</span>
              <CheckCircle2 className="w-4 h-4 text-[#4cd7f6]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold text-[#4cd7f6] tabular-nums">
                {resolvedCount}
              </span>
              <span className="text-[11px] text-[#4cd7f6] tabular-nums">
                {closureRate}% closure
              </span>
            </div>
          </div>
        </div>

        {/* Incident Table */}
        <div className="bg-[#151b2b] border border-[#434655] rounded-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#434655] flex flex-wrap items-center justify-between gap-3 bg-[#191f2f]">
            <h2 className="text-[15px] font-semibold text-[#dce2f8]">
              Active & Recent Incident Logs
            </h2>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-[#2e3545] px-2.5 py-1 rounded-lg text-[12px]">
                <Filter className="w-3.5 h-3.5 text-[#c3c6d7]" />
                <select
                  aria-label="Filter incidents by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="bg-transparent text-[#dce2f8] focus:outline-none cursor-pointer"
                >
                  <option value="all" className="bg-[#191f2f]">All Statuses</option>
                  <option value="Active" className="bg-[#191f2f]">Active</option>
                  <option value="In Progress" className="bg-[#191f2f]">In Progress</option>
                  <option value="Dispatched" className="bg-[#191f2f]">Dispatched</option>
                  <option value="Resolved" className="bg-[#191f2f]">Resolved</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => setSortByPriority((s) => !s)}
                className={`px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                  sortByPriority
                    ? "bg-[#2563eb] text-[#eeefff]"
                    : "bg-[#2e3545] text-[#c3c6d7] hover:text-[#dce2f8]"
                }`}
              >
                {sortByPriority ? "Sorted: Priority" : "Sort Priority"}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#434655] text-[12px] text-[#c3c6d7] bg-[#070e1d]">
                  <th className="p-3.5 font-medium">Incident ID</th>
                  <th className="p-3.5 font-medium">Incident Type</th>
                  <th className="p-3.5 font-medium">Zone</th>
                  <th className="p-3.5 font-medium">Priority</th>
                  <th className="p-3.5 font-medium">Reported Time</th>
                  <th className="p-3.5 font-medium">Status</th>
                  <th className="p-3.5 font-medium">Assigned Staff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#434655]/70 text-[13px]">
                {filteredIncidents.map((inc) => {
                  const isSelected = inc.id === selectedIncident?.id;
                  const priorityColor =
                    inc.priority === "Critical"
                      ? "text-[#ffb4ab]"
                      : inc.priority === "High"
                      ? "text-orange-300"
                      : "text-amber-300";
                  const statusColor =
                    inc.status === "Resolved"
                      ? "text-[#4cd7f6]"
                      : inc.status === "Active"
                      ? "text-amber-300"
                      : "text-[#b4c5ff]";

                  return (
                    <tr
                      key={inc.id}
                      onClick={() => setSelectedIncidentId(inc.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[#2563eb]/15"
                          : "hover:bg-[#191f2f]"
                      }`}
                    >
                      <td className="p-3.5 font-semibold font-mono text-[#b4c5ff]">{inc.id}</td>
                      <td className="p-3.5 font-medium text-[#dce2f8]">{inc.type}</td>
                      <td className="p-3.5 text-[#c3c6d7]">{inc.zone}</td>
                      <td className={`p-3.5 font-semibold ${priorityColor}`}>{inc.priority}</td>
                      <td className="p-3.5 text-[#c3c6d7] font-mono tabular-nums">
                        {inc.reportedTime}
                      </td>
                      <td className={`p-3.5 font-medium ${statusColor}`}>{inc.status}</td>
                      <td className="p-3.5 text-[#c3c6d7]">{inc.assignedStaff}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#434655] bg-[#070e1d] text-[12px] text-[#c3c6d7] tabular-nums">
            Showing {filteredIncidents.length} of {incidents.length} incidents
          </div>
        </div>
      </div>

      {/* Right Column: Incident Inspector */}
      {selectedIncident && (
        <aside className="bg-[#151b2b] border border-[#434655] rounded-xl p-5 flex flex-col gap-5 h-fit">
          <div className="flex items-center justify-between border-b border-[#434655] pb-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#ffb4ab]" />
              <h3 className="text-[16px] font-semibold text-[#dce2f8]">
                Inspector: {selectedIncident.id}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="incident-priority-select" className="sr-only">
                Incident priority
              </label>
              <select
                id="incident-priority-select"
                value={selectedIncident.priority}
                onChange={(e) =>
                  void updateIncidentPriority(
                    selectedIncident.id,
                    e.target.value as IncidentPriority
                  )
                }
                className={`bg-[#191f2f] border border-[#434655] rounded-lg px-2 py-1 text-[12px] font-semibold cursor-pointer focus:outline-none focus:border-[#4cd7f6] ${
                  selectedIncident.priority === "Critical" ? "text-[#ffb4ab]" : "text-amber-300"
                }`}
              >
                <option value="Critical">Critical Priority</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wider">
              Incident Description
            </div>
            <p className="text-[13px] text-[#dce2f8] bg-[#191f2f] p-3.5 rounded-xl border border-[#434655] leading-relaxed">
              {selectedIncident.description}
            </p>
            <div className="flex items-center gap-1.5 text-[12px] text-[#c3c6d7] pt-1">
              <MapPin className="w-4 h-4 text-[#b4c5ff]" />
              <span>Zone: {selectedIncident.sectorDetail}</span>
            </div>
          </div>

          <div className="space-y-1.5 bg-[#191f2f] p-3.5 rounded-xl border border-[#b4c5ff]/30">
            <div className="flex items-center gap-1.5 text-[#b4c5ff] text-[12px] font-semibold">
              <Bot className="w-4 h-4" />
              <span>AI Recommended Action</span>
            </div>
            <p className="text-[13px] text-[#dce2f8] leading-relaxed">
              {selectedIncident.aiRecommendation}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#191f2f] p-3 rounded-xl border border-[#434655]">
              <div className="text-[11px] text-[#c3c6d7] mb-1">Assigned Personnel</div>
              <div className="text-[13px] font-semibold text-[#dce2f8] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#4cd7f6] shrink-0" />
                <span className="truncate">{selectedIncident.assignedStaff}</span>
              </div>
            </div>
            <div className="bg-[#191f2f] p-3 rounded-xl border border-[#434655]">
              <div className="text-[11px] text-[#c3c6d7] mb-1">Current Status</div>
              <div className="text-[13px] font-semibold text-amber-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>{selectedIncident.status}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wider">
              Timeline of Updates
            </div>
            <div className="space-y-3 text-[12px] border-l border-[#434655] pl-4 ml-1.5">
              {selectedIncident.timeline.map((item, idx) => (
                <div key={idx} className="relative">
                  <div
                    className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full ${
                      item.tone === "error"
                        ? "bg-[#ffb4ab]"
                        : item.tone === "warning"
                        ? "bg-amber-400"
                        : item.tone === "secondary"
                        ? "bg-[#4cd7f6]"
                        : "bg-[#2563eb]"
                    }`}
                  />
                  <div className="text-[11px] text-[#c3c6d7] font-mono">{item.time}</div>
                  <div className="text-[#dce2f8] mt-0.5">{item.note}</div>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!timelineDraft.trim() || addingTimeline) return;
                setAddingTimeline(true);
                try {
                  await addIncidentTimelineNote(selectedIncident.id, timelineDraft);
                  setTimelineDraft("");
                } finally {
                  setAddingTimeline(false);
                }
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={timelineDraft}
                onChange={(e) => setTimelineDraft(e.target.value)}
                placeholder="Add timeline note..."
                aria-label="Add timeline note"
                className="flex-1 bg-[#191f2f] border border-[#434655] rounded-lg px-2.5 py-1.5 text-[12px] text-[#dce2f8] placeholder-[#8d90a0] focus:outline-none focus:border-[#4cd7f6]"
              />
              <button
                type="submit"
                disabled={addingTimeline || timelineDraft.trim().length < 2}
                className="px-3 py-1.5 rounded-lg bg-[#232a3a] hover:bg-[#2e3545] text-[#4cd7f6] text-[12px] font-medium border border-[#434655] cursor-pointer disabled:opacity-50"
              >
                {addingTimeline ? "Adding..." : "Add Note"}
              </button>
            </form>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-[#c3c6d7] uppercase tracking-wider block">
                Resolution Notes
              </label>
              <button
                type="button"
                disabled={savingNote}
                onClick={async () => {
                  setSavingNote(true);
                  try {
                    await saveIncidentNote(selectedIncident.id, noteDraft);
                  } finally {
                    setSavingNote(false);
                  }
                }}
                className="text-[11px] text-[#4cd7f6] hover:underline font-medium cursor-pointer disabled:opacity-50"
              >
                {savingNote ? "Saving..." : "Save Note"}
              </button>
            </div>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Enter notes or status updates..."
              rows={2}
              className="w-full bg-[#191f2f] border border-[#434655] rounded-xl p-2.5 text-[13px] text-[#dce2f8] placeholder-[#8d90a0] focus:outline-none focus:border-[#4cd7f6]"
            />
          </div>

          {/* Action Buttons */}
          <div className="relative">
            {assignMenuOpen && (
              <div className="mb-2 bg-[#191f2f] border border-[#434655] rounded-xl p-2 space-y-1">
                <p className="text-[11px] text-[#c3c6d7] px-2 py-1">Select Staff Unit</p>
                {STAFF_ROSTER.map((staff) => (
                  <button
                    key={staff}
                    type="button"
                    onClick={() => {
                      void assignIncidentStaff(selectedIncident.id, staff);
                      setAssignMenuOpen(false);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] text-[#dce2f8] hover:bg-[#232a3a] cursor-pointer"
                  >
                    {staff}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#434655]">
              <button
                type="button"
                onClick={() => setAssignMenuOpen((o) => !o)}
                className="flex items-center justify-center gap-1.5 py-2 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[12px] font-medium cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Assign staff</span>
              </button>
              <button
                type="button"
                disabled={!nextStatus(selectedIncident.status)}
                onClick={() => {
                  const targetStatus = nextStatus(selectedIncident.status);
                  if (!targetStatus) return;
                  void updateIncidentStatus(selectedIncident.id, targetStatus, noteDraft);
                }}
                className="flex items-center justify-center gap-1.5 py-2 bg-[#232a3a] hover:bg-[#2e3545] text-[#dce2f8] rounded-xl text-[12px] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {nextStatus(selectedIncident.status)
                    ? `Mark ${nextStatus(selectedIncident.status)}`
                    : "Closed"}
                </span>
              </button>
              <button
                type="button"
                disabled={selectedIncident.priority === "Critical"}
                onClick={() => void escalateIncident(selectedIncident.id)}
                className="flex items-center justify-center gap-1.5 py-2 bg-[#93000a]/30 hover:bg-[#93000a]/50 text-[#ffb4ab] rounded-xl text-[12px] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{selectedIncident.priority === "Critical" ? "Max Priority" : "Escalate"}</span>
              </button>
              <button
                type="button"
                disabled={selectedIncident.status === "Resolved"}
                onClick={() =>
                  void updateIncidentStatus(
                    selectedIncident.id,
                    "Resolved",
                    noteDraft || "Resolved by Command Center."
                  )
                }
                className="flex items-center justify-center gap-1.5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] rounded-xl text-[12px] font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{selectedIncident.status === "Resolved" ? "Resolved" : "Resolve"}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Report New Incident Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#191f2f] border border-[#434655] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-semibold text-[#dce2f8]">Report New Incident</h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-[#c3c6d7] hover:text-[#dce2f8] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitNew} className="space-y-3.5">
              <div>
                <label className="block text-[12px] text-[#c3c6d7] mb-1">Incident Type</label>
                <select
                  value={newForm.type}
                  onChange={(e) => setNewForm((f) => ({ ...f, type: e.target.value }))}
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                >
                  <option>Crowd congestion</option>
                  <option>Blocked pathway</option>
                  <option>Medical assistance request</option>
                  <option>Temporary facility closure</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#c3c6d7] mb-1">Zone</label>
                  <select
                    value={newForm.zone}
                    onChange={(e) => setNewForm((f) => ({ ...f, zone: e.target.value }))}
                    className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.shortName}>
                        {z.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#c3c6d7] mb-1">Priority</label>
                  <select
                    value={newForm.priority}
                    onChange={(e) =>
                      setNewForm((f) => ({
                        ...f,
                        priority: e.target.value as IncidentPriority,
                      }))
                    }
                    className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[12px] text-[#c3c6d7] mb-1">Assign Staff</label>
                <select
                  value={newForm.assignedStaff}
                  onChange={(e) => setNewForm((f) => ({ ...f, assignedStaff: e.target.value }))}
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl px-3 py-2 text-[13px] text-[#dce2f8]"
                >
                  {STAFF_ROSTER.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] text-[#c3c6d7] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={newForm.description}
                  onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Describe the sector condition and immediate safety impact..."
                  className="w-full bg-[#151b2b] border border-[#434655] rounded-xl p-3 text-[13px] text-[#dce2f8]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#434655] text-[13px] text-[#dce2f8] hover:bg-[#232a3a]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] text-[13px] font-semibold"
                >
                  Submit Incident
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
