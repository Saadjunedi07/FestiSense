import assert from "node:assert/strict";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createOrganizerApp } from "./serverApp";
import {
  buildSecurityHeaders,
  classifyGeminiError,
  createRateLimiter,
  getGeminiErrorDiagnostics,
  loadServerEnv,
  resolveGeminiApiKey,
  verifyOrganizerRequest,
} from "./serverSecurity";

test("createRateLimiter enforces window limit and resets after expiry", () => {
  const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 2 });
  const t0 = 1_000_000;

  assert.equal(limiter.check("1.2.3.4", t0).allowed, true);
  assert.equal(limiter.check("1.2.3.4", t0 + 500).allowed, true);

  const blocked = limiter.check("1.2.3.4", t0 + 1_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);

  assert.equal(limiter.check("5.6.7.8", t0 + 1_000).allowed, true);
  assert.equal(limiter.check("1.2.3.4", t0 + 10_001).allowed, true);
});

test("buildSecurityHeaders sets strict headers and HSTS only in production", () => {
  const devHeaders = buildSecurityHeaders({ isProd: false });
  assert.equal(devHeaders["X-Content-Type-Options"], "nosniff");
  assert.equal(devHeaders["X-Frame-Options"], "DENY");
  assert.equal(devHeaders["Permissions-Policy"], "geolocation=(), microphone=(), camera=()");
  assert.equal(devHeaders["Strict-Transport-Security"], undefined);
  assert.ok(devHeaders["Content-Security-Policy"].includes("frame-ancestors 'none'"));
  assert.ok(devHeaders["Content-Security-Policy"].includes("script-src 'self' 'unsafe-inline'"));
  const devConnectSrc = devHeaders["Content-Security-Policy"].match(/connect-src ([^;]+)/)?.[1];
  assert.ok(devConnectSrc);
  for (const source of [
    "'self'",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "ws://localhost:3000",
    "ws://127.0.0.1:3000",
    "ws:",
    "wss:",
  ]) {
    assert.ok(devConnectSrc.split(/\s+/).includes(source), `development CSP includes ${source}`);
  }

  const prodHeaders = buildSecurityHeaders({
    isProd: true,
    connectSrcExtra: "https://api.festisense.example",
  });
  assert.ok(prodHeaders["Strict-Transport-Security"].includes("max-age=31536000"));
  assert.ok(prodHeaders["Content-Security-Policy"].includes("https://api.festisense.example"));
  assert.ok(prodHeaders["Content-Security-Policy"].includes("script-src 'self'"));
  assert.ok(!prodHeaders["Content-Security-Policy"].includes("script-src 'self' 'unsafe-inline'"));
  const prodConnectSrc = prodHeaders["Content-Security-Policy"].match(/connect-src ([^;]+)/)?.[1];
  assert.ok(prodConnectSrc);
  for (const source of [
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "ws://localhost:3000",
    "ws://127.0.0.1:3000",
    "ws:",
    "wss:",
  ]) {
    assert.ok(!prodConnectSrc.split(/\s+/).includes(source), `production CSP excludes ${source}`);
  }
});

test("verifyOrganizerRequest enforces Basic Auth or ALB OIDC when enabled", () => {
  assert.equal(verifyOrganizerRequest({}, { NODE_ENV: "development" }).authorized, true);

  const misconfigured = verifyOrganizerRequest({}, { NODE_ENV: "production" });
  assert.equal(misconfigured.authorized, false);
  assert.equal(misconfigured.status, 503);

  const missingCreds = verifyOrganizerRequest(
    {},
    { NODE_ENV: "production", ORGANIZER_ACCESS_PASSWORD: "secret-password" }
  );
  assert.equal(missingCreds.authorized, false);
  assert.equal(missingCreds.status, 401);

  const validCreds = Buffer.from("organizer:secret-password", "utf8").toString("base64");
  const authorized = verifyOrganizerRequest(
    { authorization: `Basic ${validCreds}` },
    { NODE_ENV: "production", ORGANIZER_ACCESS_PASSWORD: "secret-password" }
  );
  assert.equal(authorized.authorized, true);

  const albOidc = verifyOrganizerRequest(
    { "x-amzn-oidc-identity": "ops-lead@festisense.org" },
    { NODE_ENV: "production", TRUST_ALB_OIDC: "true" }
  );
  assert.equal(albOidc.authorized, true);
});

test("loadServerEnv loads .env from app directory regardless of cwd without overriding existing env", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "festisense-org-env-"));
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    fs.writeFileSync(path.join(tmpDir, ".env"), "GEMINI_API_KEY=test-from-app-dir\n", "utf8");
    const loaded = loadServerEnv(tmpDir);
    assert.ok(loaded.some((p) => p.endsWith(".env")));
    assert.equal(process.env.GEMINI_API_KEY, "test-from-app-dir");
  } finally {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("resolveGeminiApiKey and classifyGeminiError handle missing, invalid, and rate-limited keys", () => {
  assert.equal(resolveGeminiApiKey({}).ok, false);
  assert.equal(resolveGeminiApiKey({ GEMINI_API_KEY: "MY_GEMINI_API_KEY" }).ok, false);
  assert.deepEqual(resolveGeminiApiKey({ GEMINI_API_KEY: "real-test-key" }), {
    ok: true,
    apiKey: "real-test-key",
  });

  const authErr = classifyGeminiError({ status: 401, message: "API key not valid: real-test-key" });
  assert.equal(authErr.status, 502);
  assert.ok(!authErr.error.includes("real-test-key"));

  const rateErr = classifyGeminiError({ status: 429, message: "Quota exceeded" });
  assert.equal(rateErr.status, 429);
});

test("Gemini diagnostics classify auth, quota, unavailable-model, and network failures safely", () => {
  const cases = [
    {
      label: "authentication",
      error: {
        name: "ApiError",
        status: 401,
        message: JSON.stringify({
          error: {
            code: 401,
            status: "UNAUTHENTICATED",
            message: "API key not valid: secret-key Authorization: Bearer private-token",
          },
        }),
      },
      secretValues: ["secret-key", "private-token"],
      expectedCode: "UNAUTHENTICATED",
      expectedClassification: "Gemini API authentication failed",
    },
    {
      label: "quota",
      error: {
        name: "ApiError",
        status: 429,
        message: JSON.stringify({
          error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" },
        }),
      },
      secretValues: [],
      expectedCode: "RESOURCE_EXHAUSTED",
      expectedClassification: "temporarily rate-limited",
    },
    {
      label: "unavailable model",
      error: {
        name: "ApiError",
        status: 404,
        message: JSON.stringify({
          error: { code: 404, status: "NOT_FOUND", message: "Model was not found" },
        }),
      },
      secretValues: [],
      expectedCode: "NOT_FOUND",
      expectedClassification: "configured Gemini model is unavailable",
    },
    {
      label: "network failure",
      error: { name: "TypeError", message: "fetch failed", cause: { code: "ECONNRESET" } },
      secretValues: [],
      expectedCode: "ECONNRESET",
      expectedClassification: "Unable to reach the Gemini API",
    },
  ];

  for (const testCase of cases) {
    const diagnostics = getGeminiErrorDiagnostics(testCase.error, testCase.secretValues);
    const classification = classifyGeminiError(testCase.error);
    assert.ok(diagnostics.name, `${testCase.label} has an error name`);
    assert.equal(diagnostics.code, testCase.expectedCode, `${testCase.label} exposes provider/system code`);
    assert.ok(
      classification.error.includes(testCase.expectedClassification),
      `${testCase.label} is classified for operators`
    );
    assert.ok(!diagnostics.message.includes("secret-key"), "API keys are redacted");
    assert.ok(!diagnostics.message.includes("private-token"), "authorization tokens are redacted");
  }

  const request = "Operator: confidential festival incident";
  const diagnostic = getGeminiErrorDiagnostics(
    { name: "ApiError", status: 400, message: `Invalid request: ${request}` },
    [request]
  );
  assert.ok(!diagnostic.message.includes(request), "request content is redacted");
});

test("/api/agent/chat uses Local Demo Mode for missing/invalid keys and Gemini when available", async () => {
  // 1. Missing key -> grounded local response
  const missingApp = await createOrganizerApp({
    env: { NODE_ENV: "development" },
    enableStaticOrVite: false,
  });
  const missingServer = missingApp.listen(0);
  try {
    const port = (missingServer.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Summarize active incidents." }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(body.localDemoMode, true);
    assert.ok(body.reply.includes("Local Demo Mode"));
  } finally {
    missingServer.close();
  }

  // 2. Invalid key -> local response without leaking key
  const fakeInvalidKey = "invalid-key-should-not-leak";
  const invalidApp = await createOrganizerApp({
    env: { NODE_ENV: "development", GEMINI_API_KEY: fakeInvalidKey },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          throw { status: 401, message: `API key not valid: ${fakeInvalidKey}` };
        },
      },
    }),
  });
  const invalidServer = invalidApp.listen(0);
  try {
    const port = (invalidServer.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Summarize active incidents." }),
    });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(fakeInvalidKey));
    assert.ok(text.includes("Local Demo Mode"));
  } finally {
    invalidServer.close();
  }

  // 3. Valid key -> 200 structured payload without leaking key
  const validSecret = "valid-server-gemini-secret-xyz";
  let seenModel = "";
  let seenKey = "";
  const validApp = await createOrganizerApp({
    env: { NODE_ENV: "development", GEMINI_API_KEY: validSecret },
    enableStaticOrVite: false,
    createGeminiClient: (apiKey) => {
      seenKey = apiKey;
      return {
        interactions: {
          create: async (params) => {
            seenModel = String(params.model);
            return {
              output_text: JSON.stringify({
                reply: "Food Court is at 116% capacity; open Gate B bypass.",
                telemetrySources: [{ label: "Sensor FC-04", value: "2900 / 2500 (116%)" }],
                toolsUsed: ["query_telemetry_vector"],
                recommendedAction: {
                  title: "Open Gate B Bypass",
                  targetZone: "Food Court",
                  confidence: 92,
                  summary: "Redirect overflow traffic away from Vendor Row 4.",
                },
              }),
            };
          },
        },
      };
    },
  });
  const validServer = validApp.listen(0);
  try {
    const port = (validServer.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/agent/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Analyze the food court congestion." }),
    });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(validSecret));
    const parsed = JSON.parse(text) as { reply: string; recommendedAction?: { targetZone: string } };
    assert.equal(seenKey, validSecret);
    assert.equal(seenModel, "gemini-4-hydrogen");
    assert.ok(parsed.reply.includes("116%"));
    assert.equal(parsed.recommendedAction?.targetZone, "Food Court");
  } finally {
    validServer.close();
  }
});

test("Organizer Gemini quota failure falls back and a later request recovers to Gemini", async () => {
  let attempts = 0;
  const app = await createOrganizerApp({
    env: { NODE_ENV: "development", GEMINI_API_KEY: "test-key-not-returned" },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw { status: 429, message: "Quota exceeded" };
          }
          return {
            output_text: JSON.stringify({
              reply: "Gemini recovered.",
              telemetrySources: [],
              toolsUsed: [],
            }),
          };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const request = () =>
      fetch(`http://127.0.0.1:${port}/api/agent/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Summarize crowd conditions.",
          context: {
            simulated: true,
            zones: [{
              id: "zone-a",
              name: "Central Plaza",
              occupancy: 40,
              capacity: 100,
              ratePct: 40,
              predictedPct: 45,
              status: "Normal",
              flowRatePerMin: 2,
            }],
            incidents: [],
          },
        }),
      });

    const fallback = await request();
    assert.equal(fallback.status, 200);
    const fallbackBody = (await fallback.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(fallbackBody.localDemoMode, true);
    assert.ok(fallbackBody.reply.includes("Central Plaza"));
    assert.ok(fallbackBody.reply.includes("simulated"));

    const recovered = await request();
    assert.equal(recovered.status, 200);
    const recoveredBody = (await recovered.json()) as { reply: string; localDemoMode?: boolean };
    assert.equal(recoveredBody.reply, "Gemini recovered.");
    assert.equal(recoveredBody.localDemoMode, undefined);
    assert.equal(attempts, 2);
  } finally {
    server.close();
  }
});

test("Organizer caches successful initial Gemini introductions", async () => {
  let attempts = 0;
  const app = await createOrganizerApp({
    env: { NODE_ENV: "development", GEMINI_API_KEY: "test-key" },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          attempts += 1;
          return {
            output_text: JSON.stringify({
              reply: "Welcome.",
              telemetrySources: [],
              toolsUsed: [],
            }),
          };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const request = () =>
      fetch(`http://127.0.0.1:${port}/api/agent/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: "Welcome me." }),
      });
    const first = await request();
    const second = await request();
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(attempts, 1);
  } finally {
    server.close();
  }
});
