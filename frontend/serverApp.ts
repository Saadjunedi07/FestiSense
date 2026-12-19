import express from "express";
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  buildSecurityHeaders,
  classifyGeminiError,
  createRateLimiter,
  getGeminiErrorDiagnostics,
  loadServerEnv,
  resolveGeminiApiKey,
  verifyOrganizerRequest,
} from "./serverSecurity";
import { createOrganizerLocalDemoResponse } from "./serverLocalDemo";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ZoneSnapshot {
  id: string;
  name: string;
  occupancy: number;
  capacity: number;
  ratePct: number;
  predictedPct: number;
  status: string;
  flowRatePerMin: number;
}

export interface IncidentSnapshot {
  id: string;
  type: string;
  zone: string;
  priority: string;
  status: string;
  staff: string;
}

export interface AgentRequestBody {
  message?: string;
  history?: ChatTurn[];
  context?: {
    eventName?: string;
    zones?: ZoneSnapshot[];
    incidents?: IncidentSnapshot[];
    warningThreshold?: number;
    criticalThreshold?: number;
    autonomousMode?: boolean;
    simulated?: boolean;
  };
}

export interface GeminiInteractionsClient {
  interactions: {
    create(params: Record<string, unknown>): Promise<{ output_text?: string }>;
  };
}

export interface OrganizerAppOptions {
  env?: Record<string, string | undefined>;
  baseDir?: string;
  enableStaticOrVite?: boolean;
  createGeminiClient?: (apiKey: string) => GeminiInteractionsClient;
}

function defaultCreateGeminiClient(apiKey: string): GeminiInteractionsClient {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  }) as unknown as GeminiInteractionsClient;
}

export async function createOrganizerApp(options: OrganizerAppOptions = {}) {
  const baseDir = options.baseDir ?? __dirname;
  if (!options.env) {
    loadServerEnv(baseDir);
  }
  const env = options.env ?? process.env;
  const isProd = env.NODE_ENV === "production";
  const backendUrl = env.BACKEND_URL?.trim().replace(/\/+$/, "") || "";
  const organizerApiToken = env.ORGANIZER_API_TOKEN?.trim() || "";
  const createGeminiClient = options.createGeminiClient ?? defaultCreateGeminiClient;

  const geminiRateLimiter = createRateLimiter({
    windowMs: Number(env.GEMINI_RATE_LIMIT_WINDOW_MS) || 60_000,
    maxRequests: Number(env.GEMINI_RATE_LIMIT_MAX) || 20,
  });

  if (isProd && !resolveGeminiApiKey(env).ok) {
    console.warn("[startup] GEMINI_API_KEY is not configured; /api/agent/chat will return 503.");
  }

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  const securityHeaders = buildSecurityHeaders({
    isProd,
    connectSrcExtra: env.CSP_CONNECT_SRC,
  });
  app.use((_req, res, next) => {
    for (const [header, value] of Object.entries(securityHeaders)) {
      res.setHeader(header, value);
    }
    next();
  });

  app.use(express.json({ limit: "1mb" }));
  let cachedInitialIntroduction: { key: string; expiresAt: number; response: unknown } | undefined;

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "festisense-command-center" });
  });

  app.use((req, res, next) => {
    const decision = verifyOrganizerRequest(req.headers, env);
    if (!decision.authorized) {
      if (decision.status === 401) {
        res.setHeader("WWW-Authenticate", 'Basic realm="FestiSense Command Center"');
      }
      res.status(decision.status).json({ error: decision.detail || "Unauthorized" });
      return;
    }
    next();
  });

  if (backendUrl) {
    app.use("/api/v1", async (req, res) => {
      try {
        const targetUrl = `${backendUrl}${req.originalUrl}`;
        const headers: Record<string, string> = {
          Accept: "application/json",
        };
        if (req.headers["content-type"]) {
          headers["Content-Type"] = String(req.headers["content-type"]);
        }
        if (organizerApiToken) {
          headers.Authorization = `Bearer ${organizerApiToken}`;
        }
        const method = req.method.toUpperCase();
        const hasBody = method !== "GET" && method !== "HEAD";
        const upstream = await fetch(targetUrl, {
          method,
          headers,
          body: hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined,
        });
        const text = await upstream.text();
        res.status(upstream.status);
        const contentType = upstream.headers.get("content-type");
        if (contentType) {
          res.setHeader("Content-Type", contentType);
        }
        res.send(text);
      } catch {
        res.status(502).json({ detail: "Unable to reach FestiSense shared backend." });
      }
    });
  }

  app.post("/api/agent/chat", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const rate = geminiRateLimiter.check(clientIp);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSeconds));
      res.status(429).json({ error: "Rate limit exceeded. Please try again shortly." });
      return;
    }

    const body = req.body as AgentRequestBody;
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      res.status(400).json({ error: "A prompt message is required." });
      return;
    }

    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const isInitialIntroduction = history.filter((turn) => turn.role === "user").length <= 1;
    const introductionKey = createHash("sha256")
      .update(JSON.stringify({ message, history, context: body.context ?? {} }))
      .digest("hex");
    if (isInitialIntroduction && cachedInitialIntroduction) {
      if (
        cachedInitialIntroduction.key === introductionKey &&
        cachedInitialIntroduction.expiresAt > Date.now()
      ) {
        res.json(cachedInitialIntroduction.response);
        return;
      }
      if (cachedInitialIntroduction.expiresAt <= Date.now()) {
        cachedInitialIntroduction = undefined;
      }
    }

    const keyCheck = resolveGeminiApiKey(env);
    if (!keyCheck.ok) {
      res.json(createOrganizerLocalDemoResponse(body));
      return;
    }

    const sensitiveRequestContent = [keyCheck.apiKey];
    try {
      const ai = createGeminiClient(keyCheck.apiKey);
      const zones = Array.isArray(body?.context?.zones) ? body.context.zones : [];
      const incidents = Array.isArray(body?.context?.incidents) ? body.context.incidents : [];
      const eventName =
        body?.context?.eventName || "Winter Wonderland Festival - North Pole Zone";
      const snapshotStatus =
        body.context?.simulated === true
          ? "This app snapshot is marked simulated."
          : "This app snapshot is not independently verified as live.";
      const warningThreshold = body?.context?.warningThreshold ?? 75;
      const criticalThreshold = body?.context?.criticalThreshold ?? 90;

      const systemInstruction = [
        `You are FestiSense AI Agent, the operations intelligence copilot for "${eventName}".`,
        `You advise human festival safety operators using the zone occupancy metrics and incident records supplied in this request.`,
        snapshotStatus,
        `Never describe supplied data as real-time or independently verified. Clearly distinguish provided predictions from current occupancy.`,
        `Current thresholds: Warning >= ${warningThreshold}%, Critical >= ${criticalThreshold}%.`,
        `Supplied Zone Snapshot: ${JSON.stringify(zones)}`,
        `Supplied Incident Snapshot: ${JSON.stringify(incidents)}`,
        `Keep your reply concise, actionable, and grounded only in supplied records.`,
        `Populate telemetrySources only with references in the supplied context; never invent sensor references.`,
      ].join("\n");

      const historyText =
        history.length > 0
          ? history
              .map((t) => `${t.role === "user" ? "Operator" : "FestiSense Agent"}: ${t.content}`)
              .join("\n") + "\n"
          : "";

      const fullPrompt = `${historyText}Operator: ${message}`;
      sensitiveRequestContent.push(message, fullPrompt, systemInstruction);

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        input: fullPrompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: {
                type: "string",
                description:
                  "Concise operational answer grounded in current zone percentages and incident data.",
              },
              telemetrySources: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "string" },
                  },
                  required: ["label", "value"],
                },
              },
              toolsUsed: {
                type: "array",
                items: { type: "string" },
              },
              recommendedAction: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  targetZone: { type: "string" },
                  confidence: { type: "number" },
                  summary: { type: "string" },
                },
                required: ["title", "targetZone", "confidence", "summary"],
              },
            },
            required: ["reply", "telemetrySources", "toolsUsed"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Empty response received from Gemini model." });
        return;
      }

      const parsed = JSON.parse(rawText);
      if (isInitialIntroduction) {
        cachedInitialIntroduction = {
          key: introductionKey,
          expiresAt: Date.now() + 5 * 60_000,
          response: parsed,
        };
      }
      res.json(parsed);
    } catch (err: unknown) {
      const classified = classifyGeminiError(err);
      const diagnostics = getGeminiErrorDiagnostics(err, sensitiveRequestContent);
      console.error("[/api/agent/chat] Gemini request failed:", {
        category: classified.error,
        ...diagnostics,
      });
      res.json(createOrganizerLocalDemoResponse(body));
    }
  });

  if (options.enableStaticOrVite !== false) {
    if (!isProd) {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        configFile: path.resolve(baseDir, "vite.config.ts"),
        root: baseDir,
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(baseDir, "dist");
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(distDir) && fs.existsSync(indexPath)) {
        app.use(express.static(distDir));
        app.get("*", (_req, res) => {
          res.sendFile(indexPath);
        });
      } else {
        console.error("[startup] Production build output dist/index.html was not found.");
        app.get("*", (_req, res) => {
          res.status(503).send("Production build output not found.");
        });
      }
    }
  }

  return app;
}
