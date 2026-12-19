import { useEffect, useRef, useState } from 'react';
import type { RoutePreference, ScreenTab } from '../data/festivalData';
import { fetchWithGeminiRetry } from '../api/geminiRetry';

interface RoutePreview {
  title: string;
  destinationId: string;
  destinationName: string;
  densityLabel: string;
  distanceMeters: number;
  durationMinutes: number;
  routeMode: 'optimal' | 'accessible' | 'fastest';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  localDemoMode?: boolean;
  quickReplies?: string[];
  recommendedRoute?: RoutePreview;
}

interface AIGuideScreenProps {
  accessibilityMode: boolean;
  onNavigateToDestination: (destinationId: string, preference?: RoutePreference) => void;
  onSelectTab: (tab: ScreenTab) => void;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'assistant',
    text: 'This guide uses bundled festival demo data, not live conditions. I can help find facilities, sample navigation routes, accessibility features, and safety resources.',
    timestamp: 'Local Demo',
    localDemoMode: true,
    quickReplies: ['Find low-queue restrooms', 'Fastest route to North Stage'],
  },
  {
    id: 'msg-2',
    role: 'user',
    text: 'Show me alternative routes to the Sunset Stage that avoid the heavy bottleneck near the food trucks.',
    timestamp: 'Just now',
  },
  {
    id: 'msg-3',
    role: 'assistant',
    text: 'Sample route from the bundled demo map: Pathway C Bypass avoids the food-court area. Route distance, crowd details, and timing are illustrative, not live.',
    timestamp: 'Local Demo',
    localDemoMode: true,
    recommendedRoute: {
      title: 'Pathway C Bypass',
      destinationId: 'sunset-stage',
      destinationName: 'Sunset Stage',
      densityLabel: 'Low density',
      distanceMeters: 320,
      durationMinutes: 4,
      routeMode: 'optimal',
    },
  },
];

const PRESET_PROMPTS = [
  'Where is the quietest rest zone?',
  'Step-free route to the Ice Rink',
  'Which attraction has the shortest listed wait in the demo data?',
];

export function AIGuideScreen({
  accessibilityMode,
  onNavigateToDestination,
  onSelectTab,
}: AIGuideScreenProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const requestInFlightRef = useRef(false);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading || requestInFlightRef.current) return;

    requestInFlightRef.current = true;
    setErrorMsg(null);
    setPresetsOpen(false);
    setInputValue('');

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsLoading(true);
    setRetryAttempt(0);

    try {
      const requestInit: RequestInit = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          accessibilityMode,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      };
      const { response: geminiResponse } = await fetchWithGeminiRetry(
        '/api/ai-guide',
        requestInit,
        setRetryAttempt
      );

      let response = geminiResponse;
      if (
        !response.ok &&
        (response.status === 429 || response.status === 502 || response.status === 503)
      ) {
        response = await fetch('/api/ai-guide/demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: trimmed, accessibilityMode }),
        });
        if (!response.ok) {
          const fallbackFailure: unknown = await response.json().catch(() => null);
          const fallbackError =
            typeof fallbackFailure === 'object' &&
            fallbackFailure !== null &&
            'error' in fallbackFailure &&
            typeof fallbackFailure.error === 'string'
              ? fallbackFailure.error
              : `Local Demo fallback failed with HTTP ${response.status}.`;
          throw new Error(fallbackError);
        }
      }

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to reach AI Guide.');
      }
      if (typeof data?.reply !== 'string' || !data.reply.trim()) {
        throw new Error('AI Guide returned an incomplete response.');
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.reply || 'Telemetry checked. Ready for your next question.',
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        localDemoMode: data.localDemoMode === true,
        recommendedRoute: data.recommendedRoute,
        quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies.slice(0, 3) : undefined,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const errText = err instanceof Error ? err.message : 'Unable to reach FestiSense AI Guide.';
      setErrorMsg(errText);
    } finally {
      requestInFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };

    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setErrorMsg('Voice input is not supported in this browser. Type your question below.');
      return;
    }

    try {
      setListening(true);
      const recognition = new RecognitionCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setInputValue(transcript);
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 md:px-8 py-6 flex flex-col gap-6">
      {/* Hero / Intro Banner */}
      <section className="bg-surface-container p-6 rounded-xl border border-outline-variant/30 relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div
          className="absolute -right-10 -bottom-10 w-64 h-64 bg-primary-container/10 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="space-y-2 z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-high text-tertiary text-label-md">
            <span className="material-symbols-outlined text-sm icon-filled">smart_toy</span>
            <span>Visitor AI Assistant</span>
          </div>
          <h1 className="text-headline-lg text-on-surface font-semibold">
            Your Festival Companion
          </h1>
          <p className="text-body-lg text-on-surface-variant">
            Ask about illustrative crowd listings, sample routes, restroom locations, accessibility,
            or festival facilities using bundled demo data.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 z-10 shrink-0">
          <button
            type="button"
            onClick={() =>
              sendMessage(
                'Summarize the bundled crowd demo data and list a lower-density attraction.'
              )
            }
            disabled={isLoading}
            className="px-4 py-2.5 bg-primary-container text-on-primary-container rounded-xl text-label-md font-medium flex items-center gap-2 hover:opacity-90 transition-all active:scale-98 cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            <span className="material-symbols-outlined text-sm">bolt</span>
            <span>Quick Demo Status</span>
          </button>
          <button
            type="button"
            onClick={() => setLogsOpen(true)}
            className="px-4 py-2.5 bg-surface-container-high text-on-surface rounded-xl text-label-md font-medium flex items-center gap-2 hover:bg-surface-bright transition-all active:scale-98 cursor-pointer min-h-[44px]"
          >
            <span className="material-symbols-outlined text-sm">history</span>
            <span>Session Logs</span>
          </button>
        </div>
      </section>

      {/* Bento Grid Layout for Assistant & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chat Interface Column (Span 7) */}
        <section className="lg:col-span-7 bg-surface-container rounded-xl border border-outline-variant/30 flex flex-col h-[600px] overflow-hidden">
          {/* Chat Header */}
          <div className="p-4 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined icon-filled">smart_toy</span>
              </div>
              <div>
                <h2 className="text-headline-sm text-on-surface font-semibold">
                  FestiSense Neural Agent
                </h2>
                <p className="text-label-sm text-secondary">
                  {accessibilityMode
                    ? 'Active · Step-free priority enabled'
                    : 'Active · Using festival demo data'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages(INITIAL_MESSAGES);
                setErrorMsg(null);
              }}
              aria-label="Reset chat conversation"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-on-surface-variant hover:text-on-surface rounded-lg hover:bg-surface-container-high transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined">refresh</span>
            </button>
          </div>

          {/* Messages Area */}
          <div
            ref={scrollAreaRef}
            className="flex-1 p-4 overflow-y-auto space-y-4 flex flex-col"
          >
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div
                    key={msg.id}
                    className="flex items-start gap-3 max-w-[85%] ml-auto flex-row-reverse"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary-container text-on-primary-container shrink-0 flex items-center justify-center">
                      <span className="material-symbols-outlined text-sm">person</span>
                    </div>
                    <div className="bg-primary-container text-on-primary-container p-4 rounded-xl rounded-tr-none space-y-1">
                      <p className="text-body-md">{msg.text}</p>
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-3 max-w-[88%]">
                  <div className="w-8 h-8 rounded-lg bg-secondary-container text-on-secondary-container shrink-0 flex items-center justify-center">
                    <span className="material-symbols-outlined text-sm">smart_toy</span>
                  </div>
                  <div className="bg-surface-container-high p-4 rounded-xl rounded-tl-none space-y-3 text-on-surface w-full">
                    {msg.localDemoMode && (
                      <span className="inline-flex px-2 py-1 rounded bg-tertiary-container/40 text-on-tertiary-container text-label-sm font-semibold">
                        Local Demo Mode
                      </span>
                    )}
                    <p className="text-body-md leading-relaxed">{msg.text}</p>

                    {msg.recommendedRoute && (
                      <div className="bg-surface-container p-3 rounded-lg border border-outline-variant/40 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined">route</span>
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-headline-sm text-on-surface font-medium truncate">
                              {msg.recommendedRoute.title}
                            </h3>
                            <p className="text-label-sm text-on-surface-variant truncate tabular-nums">
                              {msg.recommendedRoute.densityLabel} ·{' '}
                              {msg.recommendedRoute.distanceMeters}m ·{' '}
                              {msg.recommendedRoute.durationMinutes} mins
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToDestination(
                              msg.recommendedRoute!.destinationId,
                              msg.recommendedRoute!.routeMode
                            )
                          }
                          className="px-3.5 py-2 bg-secondary text-on-secondary rounded-lg text-label-md font-semibold hover:opacity-90 transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          Start Nav
                        </button>
                      </div>
                    )}

                    {msg.quickReplies && msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.quickReplies.map((reply) => (
                          <button
                            key={reply}
                            type="button"
                            onClick={() => sendMessage(reply)}
                            disabled={isLoading}
                            className="text-label-sm bg-surface-container px-3 py-1.5 rounded-lg text-primary hover:bg-primary-container hover:text-on-primary-container transition-all cursor-pointer disabled:opacity-50"
                          >
                            {reply}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start gap-3 max-w-[85%]">
                <div className="w-8 h-8 rounded-lg bg-secondary-container text-on-secondary-container shrink-0 flex items-center justify-center">
                  <span className="material-symbols-outlined text-sm">smart_toy</span>
                </div>
                <div className="bg-surface-container-high px-4 py-3 rounded-xl rounded-tl-none text-on-surface-variant text-body-sm flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                  <span>
                    {retryAttempt > 0
                      ? `Temporary issue. Retrying (${retryAttempt}/2)...`
                      : 'Checking festival demo data...'}
                  </span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="bg-error-container/80 border border-error/40 text-on-error-container p-3 rounded-xl text-body-sm flex items-center justify-between gap-3"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  aria-label="Dismiss error"
                  className="text-on-error-container hover:opacity-80 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              </div>
            )}
          </div>

          {/* Chat Input Bar */}
          <div className="p-4 bg-surface-container-low border-t border-outline-variant/20 relative">
            {presetsOpen && (
              <div className="mb-3 flex flex-wrap gap-2">
                {PRESET_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-label-sm bg-surface-container-high hover:bg-surface-bright text-on-surface px-3 py-1.5 rounded-lg border border-outline-variant/30 transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(inputValue);
              }}
              className="flex items-center gap-2 bg-surface-container-high px-3 py-1.5 rounded-xl border border-outline-variant/30 focus-within:border-secondary transition-all"
            >
              <button
                type="button"
                onClick={() => setPresetsOpen((p) => !p)}
                aria-label="Toggle suggested prompts"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined">add_circle</span>
              </button>
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Ask AI Guide about crowds, schedules, or routes..."
                aria-label="Ask AI Guide"
                className="bg-transparent border-none focus:outline-none w-full text-on-surface placeholder:text-on-surface-variant text-body-md"
              />
              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label="Voice input"
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center transition-all cursor-pointer ${
                  listening ? 'text-secondary animate-pulse' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined">mic</span>
              </button>
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                aria-label="Send message"
                className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center hover:opacity-90 transition-all active:scale-95 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined">send</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Recommendations & Facility Discovery (Span 5) */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Personalized Recommendations Module */}
          <section className="bg-surface-container p-5 rounded-xl border border-outline-variant/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-headline-sm text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-secondary">recommend</span>
                <span>AI Recommendations</span>
              </h2>
              <span className="text-label-sm px-2.5 py-1 rounded-full bg-secondary-container/20 text-secondary">
                Simulated Guide
              </span>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => onNavigateToDestination('north-stage', 'optimal')}
                className="w-full text-left p-3.5 bg-surface-container-high rounded-lg border border-outline-variant/20 hover:border-secondary/50 transition-all cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-label-sm px-2 py-0.5 rounded bg-primary-container/30 text-primary">
                        Stage Set
                      </span>
                      <span className="text-label-sm text-on-surface-variant tabular-nums">
                        Sample schedule
                      </span>
                    </div>
                    <h3 className="text-headline-sm text-on-surface group-hover:text-secondary transition-colors font-medium">
                      Neon Horizon (demo listing)
                    </h3>
                    <p className="text-body-sm text-on-surface-variant">
                      North Arena · 42% in bundled demo data (not live)
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-secondary shrink-0">
                    <span className="material-symbols-outlined">music_note</span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToDestination('water-station', 'optimal')}
                className="w-full text-left p-3.5 bg-surface-container-high rounded-lg border border-outline-variant/20 hover:border-secondary/50 transition-all cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-label-sm px-2 py-0.5 rounded bg-tertiary-container/30 text-tertiary">
                        Hydration Alert
                      </span>
                      <span className="text-label-sm text-on-surface-variant tabular-nums">
                        30m away
                      </span>
                    </div>
                    <h3 className="text-headline-sm text-on-surface group-hover:text-secondary transition-colors font-medium">
                      East Plaza Water Station
                    </h3>
                    <p className="text-body-sm text-on-surface-variant tabular-nums">
                      Demo listing: under 2 minutes (not live)
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-lg bg-surface flex items-center justify-center text-tertiary shrink-0">
                    <span className="material-symbols-outlined">water_drop</span>
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Facility Discovery Cards Module */}
          <section className="bg-surface-container p-5 rounded-xl border border-outline-variant/30 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-headline-sm text-on-surface flex items-center gap-2 font-semibold">
                <span className="material-symbols-outlined text-secondary">explore</span>
                <span>Facility Discovery</span>
              </h2>
              <button
                type="button"
                onClick={() => onSelectTab('navigate')}
                className="text-label-sm text-primary cursor-pointer hover:underline px-2 py-1"
              >
                View Map
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigateToDestination('restrooms-b', 'accessible')}
                className="text-left p-3.5 bg-surface-container-high rounded-lg border border-outline-variant/20 hover:border-secondary/50 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded bg-secondary-container/20 text-secondary flex items-center justify-center">
                    <span className="material-symbols-outlined text-sm">wc</span>
                  </div>
                  <span className="text-label-sm px-1.5 py-0.5 rounded bg-secondary/20 text-secondary">
                    Optimal
                  </span>
                </div>
                <div>
                  <h3 className="text-body-md font-semibold text-on-surface">Restrooms B</h3>
                  <p className="text-label-sm text-on-surface-variant tabular-nums">
                    120m · 1 min wait
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToDestination('first-aid', 'fastest')}
                className="text-left p-3.5 bg-surface-container-high rounded-lg border border-outline-variant/20 hover:border-secondary/50 transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded bg-tertiary-container/20 text-tertiary flex items-center justify-center">
                    <span className="material-symbols-outlined text-sm">medical_services</span>
                  </div>
                  <span className="text-label-sm px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary">
                    Clear
                  </span>
                </div>
                <div>
                  <h3 className="text-body-md font-semibold text-on-surface">Medical Tent 1</h3>
                  <p className="text-label-sm text-on-surface-variant tabular-nums">
                    250m · Staff ready
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Session Logs Modal */}
      {logsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-surface-container border border-outline-variant/40 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-headline-md text-on-surface font-semibold">
                AI Session History
              </h3>
              <button
                type="button"
                onClick={() => setLogsOpen(false)}
                aria-label="Close session logs"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="overflow-y-auto space-y-2.5 pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-surface-container-high border border-outline-variant/25 space-y-1"
                >
                  <div className="flex items-center justify-between text-label-sm">
                    <span className={m.role === 'user' ? 'text-primary' : 'text-secondary'}>
                      {m.role === 'user' ? 'Visitor Query' : 'FestiSense Agent'}
                    </span>
                    <span className="text-on-surface-variant tabular-nums">{m.timestamp}</span>
                  </div>
                  <p className="text-body-sm text-on-surface">{m.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
