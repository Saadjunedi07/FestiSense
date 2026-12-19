import crypto from "crypto";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

export function loadServerEnv(baseDir: string): string[] {
  const loadedFiles: string[] = [];
  const candidates = [
    path.resolve(baseDir, ".env.local"),
    path.resolve(baseDir, ".env"),
    path.resolve(baseDir, "..", ".env"),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      dotenv.config({ path: filePath, override: false });
      loadedFiles.push(filePath);
    }
  }
  return loadedFiles;
}

export function resolveGeminiApiKey(
  env: Record<string, string | undefined>
): { ok: true; apiKey: string } | { ok: false; status: number; error: string } {
  const apiKey = env.GEMINI_API_KEY?.trim() ?? "";
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return {
      ok: false,
      status: 503,
      error: "Gemini AI service is unavailable: GEMINI_API_KEY is not configured on the server.",
    };
  }
  return { ok: true, apiKey };
}

export interface GeminiErrorDiagnostics {
  name: string;
  status: number | null;
  code: string | number | null;
  message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorString(value: unknown): string | undefined {
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}

function sanitizeGeminiErrorMessage(message: string, sensitiveValues: string[]): string {
  let sanitized = message;
  for (const sensitiveValue of sensitiveValues) {
    if (sensitiveValue) {
      sanitized = sanitized.split(sensitiveValue).join("[REDACTED]");
    }
  }
  return sanitized
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(
      /\b(authorization|x-goog-api-key|api[_-]?key)\b\s*[:=]\s*["']?[^"'\s,;]+["']?/gi,
      "$1=[REDACTED]"
    )
    .replace(
      /("(?:input|system_instruction|prompt|content|contents)"\s*:\s*")(?:(?:\\.)|[^"\\])*/gi,
      '$1[REDACTED]'
    )
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 500);
}

export function getGeminiErrorDiagnostics(
  err: unknown,
  sensitiveValues: string[] = []
): GeminiErrorDiagnostics {
  const error = isRecord(err) ? err : {};
  const response = isRecord(error.response) ? error.response : {};
  const rawMessage = getErrorString(error.message) ?? (err instanceof Error ? err.message : "");
  let parsedMessage: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(rawMessage);
    if (isRecord(parsed)) {
      parsedMessage = parsed;
    }
  } catch {
    // Non-JSON SDK and network messages are handled as plain text.
  }
  const responseData = isRecord(response.data) ? response.data : {};
  const nestedError =
    (isRecord(error.error) && error.error) ||
    (isRecord(responseData.error) && responseData.error) ||
    (isRecord(parsedMessage.error) && parsedMessage.error) ||
    parsedMessage;
  const apiError = nestedError as Record<string, unknown>;
  const cause = isRecord(error.cause) ? error.cause : {};
  const statusValue = error.status ?? error.statusCode ?? response.status ?? apiError.code;
  const numericStatus = typeof statusValue === "number" ? statusValue : Number(statusValue);
  const status = Number.isInteger(numericStatus) ? numericStatus : null;
  const code =
    getErrorString(apiError.status) ??
    getErrorString(apiError.code) ??
    getErrorString(error.code) ??
    getErrorString(cause.code) ??
    null;
  const name =
    typeof error.name === "string"
      ? error.name.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 80) || "Error"
      : err instanceof Error
        ? err.name.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 80) || "Error"
        : "Error";
  const message =
    getErrorString(apiError.message) ??
    getErrorString(parsedMessage.message) ??
    rawMessage ??
    "Unknown Gemini error";

  return {
    name,
    status,
    code,
    message: sanitizeGeminiErrorMessage(message, sensitiveValues),
  };
}

export function classifyGeminiError(err: unknown): { status: number; error: string } {
  const diagnostics = getGeminiErrorDiagnostics(err);
  const status = diagnostics.status ?? 502;
  const message = diagnostics.message;
  const code = String(diagnostics.code ?? "").toUpperCase();

  if (status === 429 || /rate.?limit|quota|resource_exhausted/i.test(`${code} ${message}`)) {
    return {
      status: 429,
      error: "Gemini AI service is temporarily rate-limited. Please retry shortly.",
    };
  }
  if (/SERVICE_DISABLED|API has not been used|API is disabled/i.test(`${code} ${message}`)) {
    return {
      status: 502,
      error: "Gemini API is disabled for this project. Enable the Generative Language API.",
    };
  }
  if (status === 404 || /NOT_FOUND|model .*(not found|unavailable)|unknown model/i.test(`${code} ${message}`)) {
    return {
      status: 502,
      error: "The configured Gemini model is unavailable to this API key.",
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /api[ _-]?key|unauthenticated|unauthorized|permission_denied/i.test(message)
  ) {
    return {
      status: 502,
      error: "Gemini API authentication failed. Verify the server-side GEMINI_API_KEY.",
    };
  }
  if (
    /\b(fetch failed|network error|enotfound|econnrefused|econnreset|etimedout)\b/i.test(
      `${code} ${message}`
    )
  ) {
    return {
      status: 502,
      error: "Unable to reach the Gemini API. Check network connectivity and API availability.",
    };
  }
  return {
    status: 502,
    error: "Gemini AI service is temporarily unavailable. Please try again.",
  };
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const hits = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): RateLimitDecision {
      const cutoff = now - windowMs;
      const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

      if (recent.length >= maxRequests) {
        const oldest = recent[0] ?? now;
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        hits.set(key, recent);
        return { allowed: false, remaining: 0, retryAfterSeconds };
      }

      recent.push(now);
      hits.set(key, recent);

      if (hits.size > 5000) {
        for (const [entryKey, timestamps] of hits.entries()) {
          if (timestamps.every((ts) => ts <= cutoff)) {
            hits.delete(entryKey);
          }
        }
      }

      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - recent.length),
        retryAfterSeconds: 0,
      };
    },
  };
}

export function buildSecurityHeaders(options: {
  isProd: boolean;
  connectSrcExtra?: string;
}): Record<string, string> {
  const connectSources = [
    "'self'",
    ...(!options.isProd
      ? [
          "http://127.0.0.1:8000",
          "http://localhost:8000",
          "ws://localhost:3000",
          "ws://127.0.0.1:3000",
          "ws:",
          "wss:",
        ]
      : []),
    options.connectSrcExtra?.trim(),
  ]
    .filter(Boolean)
    .join(" ");
  const scriptSources = ["'self'", ...(!options.isProd ? ["'unsafe-inline'"] : [])].join(" ");
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      `script-src ${scriptSources}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https://lh3.googleusercontent.com",
      `connect-src ${connectSources}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
    ].join("; "),
  };

  if (options.isProd) {
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }

  return headers;
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export interface OrganizerAuthDecision {
  authorized: boolean;
  status: number;
  detail?: string;
}

export function verifyOrganizerRequest(
  headers: Record<string, string | string[] | undefined>,
  env: Record<string, string | undefined>
): OrganizerAuthDecision {
  const configuredPassword = env.ORGANIZER_ACCESS_PASSWORD?.trim() ?? "";
  const configuredUser = env.ORGANIZER_ACCESS_USERNAME?.trim() || "organizer";
  const authRequired =
    env.REQUIRE_ORGANIZER_AUTH === "true" ||
    env.NODE_ENV === "production" ||
    configuredPassword.length > 0;

  if (!authRequired) {
    return { authorized: true, status: 200 };
  }

  if (env.TRUST_ALB_OIDC === "true") {
    const oidcIdentity = headers["x-amzn-oidc-identity"];
    if (typeof oidcIdentity === "string" && oidcIdentity.trim().length > 0) {
      return { authorized: true, status: 200 };
    }
  }

  if (!configuredPassword) {
    return {
      authorized: false,
      status: 503,
      detail: "Organizer authentication is required but ORGANIZER_ACCESS_PASSWORD is not configured.",
    };
  }

  const rawAuth = headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return {
      authorized: false,
      status: 401,
      detail: "Organizer authentication required.",
    };
  }

  let decoded = "";
  try {
    decoded = Buffer.from(authHeader.slice("Basic ".length).trim(), "base64").toString("utf8");
  } catch {
    return { authorized: false, status: 401, detail: "Invalid organizer credentials." };
  }

  const sepIdx = decoded.indexOf(":");
  if (sepIdx === -1) {
    return { authorized: false, status: 401, detail: "Invalid organizer credentials." };
  }

  const user = decoded.slice(0, sepIdx);
  const pass = decoded.slice(sepIdx + 1);
  if (!safeEqual(user, configuredUser) || !safeEqual(pass, configuredPassword)) {
    return { authorized: false, status: 401, detail: "Invalid organizer credentials." };
  }

  return { authorized: true, status: 200 };
}
