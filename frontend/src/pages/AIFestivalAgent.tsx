import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BarChart2,
  Bot,
  CheckCircle2,
  Download,
  Plus,
  Radio,
  Route,
  Send,
  SlidersHorizontal,
  Terminal,
  Utensils,
  Zap,
} from "lucide-react";
import { useFestiSense } from "../context/FestiSenseContext";
import { AgentMessage } from "../types/festisense";

const QUICK_PROMPTS = [
  { label: "Which zone is becoming overcrowded?", icon: Zap },
  { label: "Recommend an alternative entrance.", icon: Route },
  { label: "Analyze the food court congestion.", icon: Utensils },
  { label: "Summarize active incidents.", icon: AlertCircle },
];

export function AIFestivalAgent() {
  const {
    zones,
    incidents,
    settings,
    isSimulatedData,
    agentSessions,
    setAgentSessions,
    activeSessionId,
    setActiveSessionId,
    createNewAgentSession,
    deployZoneDiversion,
    setActivePage,
    pushToast,
  } = useFestiSense();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [approvingMsgId, setApprovingMsgId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const requestInFlightRef = useRef(false);

  const activeSession = useMemo(
    () => agentSessions.find((s) => s.id === activeSessionId) ?? agentSessions[0],
    [agentSessions, activeSessionId]
  );

  const latestToolsUsed = useMemo(() => {
    const msgs = activeSession?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i -= 1) {
      if (msgs[i].toolsUsed && msgs[i].toolsUsed!.length > 0) {
        return msgs[i].toolsUsed!;
      }
    }
    return ["query_telemetry_vector", "predict_occupancy_15m", "evaluate_gate_capacity"];
  }, [activeSession]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading || requestInFlightRef.current || !activeSession) return;

    requestInFlightRef.current = true;
    setLastError(null);
    const nowTime =
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) +
      " EST";

    const userMsg: AgentMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: nowTime,
    };

    const currentHistory = activeSession.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setAgentSessions((prev) =>
      prev.map((sess) =>
        sess.id === activeSession.id
          ? {
              ...sess,
              title:
                sess.messages.length === 0
                  ? trimmed.slice(0, 38) + (trimmed.length > 38 ? "..." : "")
                  : sess.title,
              subtitle: trimmed,
              messages: [...sess.messages, userMsg],
            }
          : sess
      )
    );
    setInput("");
    setLoading(true);

    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }, 50);

    try {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: currentHistory,
          context: {
            eventName: settings.eventZoneTitle,
            warningThreshold: settings.warningThreshold,
            criticalThreshold: settings.criticalThreshold,
            autonomousMode: settings.autonomousMode,
            simulated: isSimulatedData,
            zones: zones.map((z) => ({
              id: z.id,
              name: z.name,
              occupancy: z.occupancy,
              capacity: z.capacity,
              ratePct: Math.round((z.occupancy / z.capacity) * 100),
              predictedPct: z.predicted30mPct,
              status:
                z.occupancy / z.capacity >= 1
                  ? "Overload"
                  : z.occupancy / z.capacity >= settings.criticalThreshold / 100
                  ? "Warning"
                  : "Normal",
              flowRatePerMin: z.flowRatePerMin,
            })),
            incidents: incidents
              .filter((i) => i.status !== "Resolved")
              .map((i) => ({
                id: i.id,
                type: i.type,
                zone: i.zone,
                priority: i.priority,
                status: i.status,
                staff: i.assignedStaff,
              })),
          },
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Request failed with status ${response.status}`);
      }
      if (typeof data?.reply !== "string" || !data.reply.trim()) {
        throw new Error("Received an incomplete response from Gemini AI Agent.");
      }

      const assistantMsg: AgentMessage = {
        id: `msg-a-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        timestamp:
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }) + " EST",
        telemetrySources: data.telemetrySources,
        toolsUsed: data.toolsUsed,
        recommendedAction: data.recommendedAction,
        localDemoMode: data.localDemoMode === true,
      };

      setAgentSessions((prev) =>
        prev.map((sess) =>
          sess.id === activeSession.id
            ? { ...sess, messages: [...sess.messages, assistantMsg] }
            : sess
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unable to reach AI Festival Agent.";
      setLastError(msg);
      const errMsg: AgentMessage = {
        id: `msg-e-${Date.now()}`,
        role: "assistant",
        content: "Unable to complete AI analysis for this prompt.",
        error: msg,
        timestamp:
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }) + " EST",
      };
      setAgentSessions((prev) =>
        prev.map((sess) =>
          sess.id === activeSession.id
            ? { ...sess, messages: [...sess.messages, errMsg] }
            : sess
        )
      );
    } finally {
      requestInFlightRef.current = false;
      setLoading(false);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
      }, 60);
    }
  };

  const handleApproveAction = async (msgId: string, targetZone: string, title: string) => {
    const matchedZone =
      zones.find(
        (z) =>
          z.name.toLowerCase().includes(targetZone.toLowerCase()) ||
          targetZone.toLowerCase().includes(z.shortName.toLowerCase())
      ) ?? zones[0];
    if (!matchedZone || approvingMsgId) return;

    setApprovingMsgId(msgId);
    try {
      const succeeded = await deployZoneDiversion(matchedZone.id, title, true);
      setAgentSessions((prev) =>
        prev.map((sess) =>
          sess.id === activeSession.id
            ? {
                ...sess,
                messages: sess.messages.map((m) =>
                  m.id === msgId && m.recommendedAction
                    ? {
                        ...m,
                        recommendedAction: {
                          ...m.recommendedAction,
                          approved: succeeded,
                          error: succeeded
                            ? undefined
                            : "Unable to persist diversion to the shared backend. Please verify connection and retry.",
                        },
                      }
                    : m
                ),
              }
            : sess
        )
      );
    } finally {
      setApprovingMsgId(null);
    }
  };

  const handleDismissAction = (msgId: string) => {
    setAgentSessions((prev) =>
      prev.map((sess) =>
        sess.id === activeSession.id
          ? {
              ...sess,
              messages: sess.messages.map((m) =>
                m.id === msgId && m.recommendedAction
                  ? { ...m, recommendedAction: { ...m.recommendedAction, dismissed: true } }
                  : m
              ),
            }
          : sess
      )
    );
  };

  const handleExportLog = () => {
    if (!activeSession) return;
    const text = activeSession.messages
      .map((m) => `[${m.timestamp}] ${m.role.toUpperCase()}: ${m.content}`)
      .join("\n\n");
    const blob = new Blob([text || "No messages in session."], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeSession.id}-transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({ title: "Transcript Exported", tone: "info" });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(input);
    }
  };

  return (
    <main className="flex-1 flex overflow-hidden h-[calc(100vh-65px)] bg-[#0c1322]">
      {/* Left Sessions Panel */}
      <aside className="w-72 bg-[#151b2b] border-r border-[#434655] flex-col shrink-0 hidden lg:flex">
        <div className="p-4 border-b border-[#434655] flex items-center justify-between">
          <span className="text-[15px] font-semibold text-[#dce2f8]">Active Sessions</span>
          <button
            type="button"
            onClick={createNewAgentSession}
            className="bg-[#2563eb] hover:bg-[#1d4ed8] text-[#eeefff] px-2.5 py-1 rounded-lg text-[12px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {agentSessions.map((sess) => {
            const isSelected = sess.id === activeSession?.id;
            return (
              <button
                key={sess.id}
                type="button"
                onClick={() => setActiveSessionId(sess.id)}
                className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#232a3a] border border-[#434655]"
                    : "hover:bg-[#191f2f] border border-transparent"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-[11px] font-mono ${
                      isSelected ? "text-[#4cd7f6]" : "text-[#8d90a0]"
                    }`}
                  >
                    {sess.timeLabel}
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-[#dce2f8] truncate">{sess.title}</p>
                <p className="text-[12px] text-[#c3c6d7] truncate mt-0.5">{sess.subtitle}</p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Central Chat Interface */}
      <section className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#0c1322]">
        <div className="bg-[#191f2f]/60 border-b border-[#434655] px-5 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2563eb]/25 border border-[#b4c5ff]/30 flex items-center justify-center text-[#b4c5ff]">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[16px] font-semibold text-[#dce2f8]">FestiSense AI Agent</h1>
              <p className="text-[12px] text-[#c3c6d7]">
                Real-Time Telemetry Reasoning & Dispatch Copilot
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActivePage("settings")}
              title="Agent Settings"
              className="p-2 rounded-lg text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleExportLog}
              title="Export Conversation Log"
              className="p-2 rounded-lg text-[#c3c6d7] hover:text-[#dce2f8] hover:bg-[#232a3a] cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Suggested Prompts */}
        <div className="px-5 py-2.5 bg-[#151b2b]/50 border-b border-[#434655]/60 overflow-x-auto shrink-0 flex items-center gap-2">
          {QUICK_PROMPTS.map((qp) => {
            const Icon = qp.icon;
            return (
              <button
                key={qp.label}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(qp.label)}
                className="whitespace-nowrap px-3 py-1.5 rounded-lg bg-[#191f2f] border border-[#434655] text-[12px] text-[#dce2f8] hover:border-[#4cd7f6] hover:text-[#4cd7f6] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Icon className="w-3.5 h-3.5 text-[#4cd7f6]" />
                <span>{qp.label}</span>
              </button>
            );
          })}
        </div>

        {/* Message Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeSession?.messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-12">
              <div className="w-12 h-12 rounded-2xl bg-[#191f2f] border border-[#434655] flex items-center justify-center text-[#4cd7f6] mb-3">
                <Bot className="w-6 h-6" />
              </div>
              <h2 className="text-[17px] font-semibold text-[#dce2f8]">
                Ask FestiSense AI Agent
              </h2>
              <p className="text-[13px] text-[#c3c6d7] mt-1.5">
                Query live zone capacities, bottleneck forecasts, or request crowd diversion plans
                grounded in current festival telemetry.
              </p>
            </div>
          )}

          {activeSession?.messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex items-start justify-end gap-3">
                <div className="max-w-xl bg-[#2563eb] text-[#eeefff] rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm">
                  <p className="text-[14px] leading-relaxed">{msg.content}</p>
                </div>
                <div className="w-8 h-8 rounded-full bg-[#232a3a] border border-[#434655] flex items-center justify-center text-[11px] font-semibold shrink-0">
                  OP
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#2563eb] flex items-center justify-center text-[#eeefff] shrink-0 mt-1">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="max-w-2xl bg-[#151b2b] border border-[#434655] rounded-2xl rounded-tl-sm p-5 space-y-4">
                  {msg.error ? (
                    <div className="bg-[#93000a]/30 border border-[#ffb4ab]/40 rounded-xl p-3 text-[13px] text-[#ffdad6]">
                      <p className="font-semibold">AI Service Unavailable: {msg.error}</p>
                      <p className="text-[12px] mt-1 text-[#ffdad6]/85">
                        Live telemetry dashboards and zone controls remain active. Contact a server
                        administrator if AI assistance remains offline.
                      </p>
                    </div>
                  ) : (
                    <>
                      {msg.localDemoMode && (
                        <span className="inline-flex px-2 py-1 rounded bg-[#fbbf24]/15 text-[#fbbf24] text-[10px] font-semibold">
                          Local Demo Mode
                        </span>
                      )}
                      <p className="text-[14px] text-[#dce2f8] leading-relaxed whitespace-pre-line">
                        {msg.content}
                      </p>
                    </>
                  )}

                  {!msg.error && msg.telemetrySources && msg.telemetrySources.length > 0 && (
                    <div className="bg-[#0c1322] border border-[#434655]/80 rounded-xl p-3 space-y-2">
                      <div className="text-[12px] font-semibold text-[#4cd7f6] flex items-center gap-1.5">
                        <BarChart2 className="w-3.5 h-3.5" />
                        <span>AI Telemetry References (Simulated Context)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px] font-mono text-[#c3c6d7]">
                        {msg.telemetrySources.slice(0, 2).map((src, idx) => (
                          <div
                            key={idx}
                            className="bg-[#151b2b] p-2 rounded border border-[#434655]/50"
                          >
                            <span className="text-[#4cd7f6] block text-[11px]">{src.label}</span>
                            <span className="text-[#dce2f8]">{src.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!msg.error && msg.recommendedAction && !msg.recommendedAction.dismissed && (
                    <div className="space-y-3">
                      <div className="bg-[#2563eb]/10 border border-[#b4c5ff]/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#b4c5ff]">
                            Recommended Action · {msg.recommendedAction.targetZone}
                          </div>
                          <div className="text-[14px] font-semibold text-[#dce2f8] mt-0.5">
                            {msg.recommendedAction.title}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#2563eb]/20 text-[#b4c5ff] text-[11px] font-mono tabular-nums">
                          Confidence: {msg.recommendedAction.confidence}%
                        </span>
                      </div>

                      {msg.recommendedAction.approved ? (
                        <div className="flex items-center gap-2 text-[12px] font-medium text-[#4cd7f6]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Diversion Approved & Broadcasted</span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={approvingMsgId === msg.id}
                              onClick={() =>
                                void handleApproveAction(
                                  msg.id,
                                  msg.recommendedAction!.targetZone,
                                  msg.recommendedAction!.title
                                )
                              }
                              className="bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-[#eeefff] px-4 py-2 rounded-xl text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {approvingMsgId === msg.id
                                  ? "Persisting Diversion..."
                                  : "Approve & Broadcast Diversion"}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={approvingMsgId === msg.id}
                              onClick={() => handleDismissAction(msg.id)}
                              className="bg-[#191f2f] hover:bg-[#232a3a] text-[#c3c6d7] border border-[#434655] px-4 py-2 rounded-xl text-[12px] font-medium cursor-pointer transition-colors"
                            >
                              Dismiss
                            </button>
                          </div>
                          {msg.recommendedAction.error && (
                            <p className="text-[12px] text-[#ffb4ab]">
                              {msg.recommendedAction.error}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#2563eb] flex items-center justify-center text-[#eeefff] shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-[#151b2b] border border-[#434655] rounded-2xl rounded-tl-sm px-4 py-3 text-[13px] text-[#c3c6d7]">
                Analyzing live festival telemetry and generating recommendations...
              </div>
            </div>
          )}

          {lastError && (
            <div className="text-[12px] text-[#ffb4ab] px-1">
              Last request failed: {lastError}
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-[#191f2f]/60 border-t border-[#434655] shrink-0">
          <div className="relative flex items-center">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask FestiSense AI Agent for operational insights, telemetry analysis, or diversion plans..."
              rows={1}
              className="w-full bg-[#0c1322] border border-[#434655] rounded-xl pl-4 pr-14 py-3 text-[14px] text-[#dce2f8] placeholder-[#8d90a0] focus:outline-none focus:border-[#4cd7f6] resize-none"
            />
            <button
              type="button"
              disabled={loading || !input.trim()}
              onClick={() => sendPrompt(input)}
              aria-label="Send message"
              className="absolute right-2 bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-45 text-[#eeefff] p-2 rounded-lg transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center justify-between mt-1.5 px-1 text-[11px] text-[#c3c6d7]">
            <span>Press Enter to send · Shift+Enter for new line</span>
            <span className="tabular-nums">{zones.length} Zones Synced</span>
          </div>
        </div>
      </section>

      {/* Right Context & Insights Panel */}
      <aside className="w-80 bg-[#151b2b] border-l border-[#434655] flex-col shrink-0 hidden xl:flex">
        <div className="p-4 border-b border-[#434655] flex items-center justify-between">
          <span className="text-[15px] font-semibold text-[#dce2f8]">Context & Insights</span>
          <Radio className="w-4 h-4 text-[#4cd7f6]" />
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="bg-[#191f2f] border border-[#434655] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#c3c6d7]">Model Confidence</span>
              <span className="text-[#4cd7f6] font-medium">Optimal</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[28px] font-semibold text-[#dce2f8] tabular-nums">98.4%</span>
              <span className="text-[12px] text-[#4cd7f6]">+0.6% baseline</span>
            </div>
            <div className="w-full bg-[#0c1322] h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#2563eb] to-[#4cd7f6] h-full rounded-full"
                style={{ width: "98.4%" }}
              />
            </div>
          </div>

          <div className="bg-[#191f2f] border border-[#434655] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#c3c6d7]">Active Sector Telemetry</span>
            </div>
            <div className="space-y-2">
              {zones.slice(0, 3).map((z) => {
                const pct = Math.round((z.occupancy / z.capacity) * 100);
                return (
                  <div
                    key={z.id}
                    className="bg-[#151b2b] p-2.5 rounded-lg border border-[#434655]/60 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-[12px] font-semibold text-[#dce2f8]">
                        {z.shortName}
                      </div>
                      <div className="text-[11px] text-[#c3c6d7] font-mono">Sensor {z.code}</div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`text-[13px] font-bold font-mono tabular-nums ${
                          pct >= 100
                            ? "text-[#ffb4ab]"
                            : pct >= 85
                            ? "text-amber-300"
                            : "text-[#4cd7f6]"
                        }`}
                      >
                        {pct}% cap
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#191f2f] border border-[#434655] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#c3c6d7]">Simulated Agent Tools</span>
              <Terminal className="w-4 h-4 text-[#b4c5ff]" />
            </div>
            <p className="text-[11px] text-[#8d90a0]">
              Model-reported reasoning steps (distinct from backend actions)
            </p>
            <div className="space-y-1.5 font-mono text-[12px]">
              {latestToolsUsed.map((tool) => (
                <div
                  key={tool}
                  className="bg-[#151b2b] text-[#dce2f8] p-2 rounded border border-[#434655]/60 truncate"
                >
                  {tool}
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
