import express from 'express';
import { createHash } from 'crypto';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildSecurityHeaders,
  classifyGeminiError,
  createRateLimiter,
  getGeminiErrorDiagnostics,
  getGeminiRetryAfter,
  loadServerEnv,
  resolveGeminiApiKey,
} from './serverSecurity';
import { createVisitorLocalDemoResponse } from './serverLocalDemo';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FESTIVAL_SYSTEM_INSTRUCTION = `You are FestiSense Neural Agent, the visitor AI assistant for the Winter Wonderland demo.
You help festival visitors navigate the bundled crowd demo map, find amenities, discover accessible step-free paths, locate quiet sensory retreats, and plan sample routes between stages and attractions.

The following is bundled sample data, not live telemetry. Never describe it as current or verified; label any numbers or route details as illustrative demo data. For immediate safety concerns, advise visitors to follow onsite instructions and contact festival staff.
- Overall Event Sample (illustrative, not live): 72% sample capacity, 14,250 sample visitors, 14 mins average sample wait.
- Zones & Attractions:
  1. Ice Rink (id: "ice-rink", Zone A - Central Plaza): 15 min wait, Low Wait, 58% density. Open-air winter skating. Step-free boardwalk entry.
  2. North Pole Grotto (id: "north-pole-grotto", Zone B - Pine Woods): 25 min wait, Moderate, 74% density. Accessible ramp available.
  3. Gingerbread Food Court (id: "food-court", Zone C - Culinary Lane): 5 min wait, Fast Moving, 65% density. Note: heavy bottleneck near the South Food Trucks junction (congested, 89% density).
  4. Main Amphitheater Stage / Main Stage (id: "main-stage", Central Arena): 78% capacity (high energy). Accessible elevator at Gate A & VIP Terrace Lift.
  5. Sunset Stage (id: "sunset-stage", West Pavilion): 54% density. Best reached via Pathway C Bypass (320m, 4 mins, low density, avoids food truck bottleneck).
  6. North Arena / North Stage (id: "north-stage", North Wing): 42% capacity (Low crowd density). Hosting Neon Horizon Live Set starting in 15 mins.
- Amenities & Accessibility:
  - Accessible Restrooms - Central Pavilion (id: "restrooms-central", Central Plaza): Step-free, automatic doors, grab rails, adult changing table, Short Wait (2 mins), 80m away.
  - Restrooms B (id: "restrooms-b", East Wing): Optimal, 1 min wait, 120m away.
  - Stage North Facility Restrooms (id: "restrooms-north", North Wing): Spacious turning radius, Moderate Wait (6 mins), 160m away.
  - First Aid Station / Medical Tent 1 (id: "first-aid", North Wing): Staffed 24/7, Clear, 150m-250m away.
  - Warm-Up Lounge & Café (id: "warmup-lounge", East Pavilion): Heated seating, 200m away.
  - East Plaza Water Station (id: "water-station", East Plaza): Hydration station, < 2 min wait, 30m away.
  - North Garden Retreat (id: "north-garden-retreat", North Garden): Quiet Zone, Very Quiet (38 dB), acoustic dampening canopies, 120m away.
  - East Oasis Lounge (id: "east-oasis-lounge", East Pavilion): Quiet Zone, Quiet (45 dB), sensory breakout room with weighted blankets, 250m away.
  - Accessible Entrances: Gate A - Main Entrance (Ramp 100% Clear, Elevator Operational), Gate B - East Concourse (Ramp 100% Clear, Lift Operational), Gate C - VIP Terrace Lift (Moderate Slope, ~2m wait). Total 14/14 elevators operational.
  - Emergency Exits: North Gate Exit, East Concourse Exit, South Plaza Emergency Gate (all clear).

Be concise, helpful, warm, and factual. Whenever a visitor asks about getting somewhere, avoiding crowds, finding an amenity, or needing an accessible/quiet route, include a matching recommendedRoute object with one of the exact destination IDs above. Keep replies under 80 words unless asked for a detailed itinerary.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Concise natural-language response to the visitor.',
    },
    recommendedRoute: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short route name, e.g. Pathway C Bypass' },
        destinationId: {
          type: 'string',
          description:
            'One of: ice-rink, north-pole-grotto, food-court, main-stage, sunset-stage, north-stage, restrooms-central, restrooms-b, restrooms-north, first-aid, warmup-lounge, water-station, north-garden-retreat, east-oasis-lounge',
        },
        destinationName: { type: 'string' },
        densityLabel: {
          type: 'string',
          description: 'e.g. Low density, Step-free, Quiet (38 dB)',
        },
        distanceMeters: { type: 'integer' },
        durationMinutes: { type: 'integer' },
        routeMode: {
          type: 'string',
          description: 'One of: optimal, accessible, fastest',
        },
      },
      required: [
        'title',
        'destinationId',
        'destinationName',
        'densityLabel',
        'distanceMeters',
        'durationMinutes',
        'routeMode',
      ],
    },
    quickReplies: {
      type: 'array',
      items: { type: 'string' },
      description: '2 short follow-up suggestions for the visitor.',
    },
  },
  required: ['reply'],
};

export interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface GeminiVisitorClient {
  interactions: {
    create(params: Record<string, unknown>): Promise<{ output_text?: string }>;
  };
  getRetryAfter?: () => string | undefined;
}

export interface VisitorAppOptions {
  env?: Record<string, string | undefined>;
  baseDir?: string;
  enableStaticOrVite?: boolean;
  createGeminiClient?: (apiKey: string) => GeminiVisitorClient;
}

function defaultCreateGeminiClient(apiKey: string): GeminiVisitorClient {
  let retryAfter: string | undefined;
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      retryOptions: { attempts: 1 },
      fetch: async (input, init) => {
        const response = await fetch(input, init);
        retryAfter = response.headers.get('Retry-After') ?? undefined;
        return response;
      },
    },
  }) as unknown as GeminiVisitorClient;
  return {
    getRetryAfter: () => retryAfter,
    interactions: {
      create: async (params) => {
        retryAfter = undefined;
        return ai.interactions.create(params);
      },
    },
  };
}

export async function createVisitorApp(options: VisitorAppOptions = {}) {
  const baseDir = path.resolve(options.baseDir ?? __dirname);
  if (!options.env) {
    loadServerEnv(baseDir);
  }
  const env = options.env ?? process.env;
  const isProd = env.NODE_ENV === 'production';
  const backendUrl = env.BACKEND_URL?.trim().replace(/\/+$/, '') || '';
  const createGeminiClient = options.createGeminiClient ?? defaultCreateGeminiClient;

  const geminiRateLimiter = createRateLimiter({
    windowMs: Number(env.GEMINI_RATE_LIMIT_WINDOW_MS) || 60_000,
    maxRequests: Number(env.GEMINI_RATE_LIMIT_MAX) || 20,
  });

  if (isProd && !resolveGeminiApiKey(env).ok) {
    console.warn('[startup] GEMINI_API_KEY is not configured; /api/ai-guide will return 503.');
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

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

  app.use(express.json({ limit: '1mb' }));
  let cachedInitialIntroduction: { key: string; expiresAt: number; response: unknown } | undefined;

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'festisense-visitor' });
  });

  app.post('/api/ai-guide/demo', (req: Request, res: Response) => {
    const body = req.body as { message?: string; accessibilityMode?: boolean };
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    res.json(createVisitorLocalDemoResponse(message, body.accessibilityMode === true));
  });

  if (backendUrl) {
    app.use('/api/v1', async (req: Request, res: Response) => {
      const subPath = req.path;
      const allowedVisitorPath =
        (subPath === '/health' && req.method === 'GET') || subPath.startsWith('/visitor/');
      if (!allowedVisitorPath) {
        res.status(403).json({ detail: 'Forbidden on visitor origin.' });
        return;
      }
      try {
        const targetUrl = `${backendUrl}${req.originalUrl}`;
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (req.headers['content-type']) {
          headers['Content-Type'] = String(req.headers['content-type']);
        }
        const method = req.method.toUpperCase();
        const hasBody = method !== 'GET' && method !== 'HEAD';
        const upstream = await fetch(targetUrl, {
          method,
          headers,
          body: hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined,
        });
        const text = await upstream.text();
        res.status(upstream.status);
        const contentType = upstream.headers.get('content-type');
        if (contentType) {
          res.setHeader('Content-Type', contentType);
        }
        res.send(text);
      } catch {
        res.status(502).json({ detail: 'Unable to reach FestiSense shared backend.' });
      }
    });
  }

  app.post('/api/ai-guide', async (req: Request, res: Response) => {
    const body = req.body as {
      message?: string;
      history?: ChatMessageInput[];
      accessibilityMode?: boolean;
    };
    const userMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!userMessage) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rate = geminiRateLimiter.check(clientIp);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.json(createVisitorLocalDemoResponse(userMessage, body.accessibilityMode === true));
      return;
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const isInitialIntroduction = history.filter((turn) => turn.role === 'user').length <= 1;
    const introductionKey = createHash('sha256')
      .update(JSON.stringify({ userMessage, history, accessibilityMode: body.accessibilityMode }))
      .digest('hex');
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
      res.json(createVisitorLocalDemoResponse(userMessage, body.accessibilityMode === true));
      return;
    }

    const sensitiveRequestContent = [keyCheck.apiKey, userMessage];
    let activeGeminiClient: GeminiVisitorClient | undefined;
    try {
      const ai = createGeminiClient(keyCheck.apiKey);
      activeGeminiClient = ai;

      const historyContext = history
        .map((m) => `${m.role === 'user' ? 'Visitor' : 'FestiSense Agent'}: ${m.text}`)
        .join('\n');

      const modeNote = body.accessibilityMode
        ? 'Note: The visitor currently has Accessibility Mode enabled—prioritize step-free, elevator-accessible, and low-sensory routes.'
        : '';

      const promptInput = [
        historyContext ? `Recent conversation:\n${historyContext}\n` : '',
        modeNote,
        `Current visitor request: ${userMessage}`,
      ]
        .filter(Boolean)
        .join('\n');
      sensitiveRequestContent.push(promptInput, FESTIVAL_SYSTEM_INSTRUCTION);

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: promptInput,
        system_instruction: FESTIVAL_SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim() || '';
      if (!rawText) {
        res.status(502).json({ error: 'AI Guide returned an empty response.' });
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
      const retryAfter = getGeminiRetryAfter(err) ?? activeGeminiClient?.getRetryAfter?.();
      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }
      console.error('[/api/ai-guide] Gemini request failed:', {
        category: classified.error,
        ...diagnostics,
      });
      if (
        classified.status === 429 ||
        (diagnostics.status !== null && diagnostics.status !== 502 && diagnostics.status !== 503)
      ) {
        res.json(createVisitorLocalDemoResponse(userMessage, body.accessibilityMode === true));
        return;
      }
      res.status(classified.status).json({ error: classified.error });
    }
  });

  if (options.enableStaticOrVite !== false) {
    if (isProd) {
      const distPath = path.resolve(baseDir, 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        const indexPath = path.join(distPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(503).send('Build output not found.');
        }
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        configFile: path.resolve(baseDir, 'vite.config.ts'),
        root: baseDir,
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }
  }

  return app;
}
