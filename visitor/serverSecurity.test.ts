import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createVisitorApp } from './serverApp';
import { fetchWithGeminiRetry } from './src/api/geminiRetry';
import {
  buildSecurityHeaders,
  classifyGeminiError,
  createRateLimiter,
  getGeminiErrorDiagnostics,
  getGeminiRetryAfter,
  loadServerEnv,
  resolveGeminiApiKey,
} from './serverSecurity';

test('visitor createRateLimiter blocks bursts beyond maxRequests', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  const now = 2_000_000;

  assert.equal(limiter.check('10.0.0.1', now).allowed, true);
  assert.equal(limiter.check('10.0.0.1', now + 100).allowed, true);
  const third = limiter.check('10.0.0.1', now + 200);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSeconds >= 1);
});

test('visitor buildSecurityHeaders enables dev Fast Refresh and HMR but keeps production CSP strict', () => {
  const devHeaders = buildSecurityHeaders({ isProd: false });
  assert.equal(devHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(devHeaders['X-Frame-Options'], 'DENY');
  assert.equal(
    devHeaders['Permissions-Policy'],
    'geolocation=(), camera=(), microphone=(self)'
  );
  assert.equal(devHeaders['Strict-Transport-Security'], undefined);
  assert.ok(devHeaders['Content-Security-Policy'].includes("script-src 'self' 'unsafe-inline'"));
  const devConnectSrc = devHeaders['Content-Security-Policy'].match(/connect-src ([^;]+)/)?.[1];
  assert.ok(devConnectSrc);
  for (const source of [
    "'self'",
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'ws://localhost:3001',
    'ws://127.0.0.1:3001',
    'ws:',
    'wss:',
  ]) {
    assert.ok(
      devConnectSrc.split(/\s+/).includes(source),
      `development CSP includes ${source}`
    );
  }

  const prodHeaders = buildSecurityHeaders({ isProd: true });
  assert.equal(prodHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(prodHeaders['X-Frame-Options'], 'DENY');
  assert.equal(
    prodHeaders['Permissions-Policy'],
    'geolocation=(), camera=(), microphone=(self)'
  );
  assert.ok(prodHeaders['Strict-Transport-Security'].includes('max-age=31536000'));
  assert.ok(prodHeaders['Content-Security-Policy'].includes("script-src 'self'"));
  assert.ok(
    !prodHeaders['Content-Security-Policy'].includes("script-src 'self' 'unsafe-inline'")
  );
  const prodConnectSrc = prodHeaders['Content-Security-Policy'].match(/connect-src ([^;]+)/)?.[1];
  assert.ok(prodConnectSrc);
  assert.ok(prodConnectSrc.split(/\s+/).includes("'self'"));
  for (const source of [
    'http://127.0.0.1:8000',
    'http://localhost:8000',
    'ws://localhost:3001',
    'ws://127.0.0.1:3001',
    'ws:',
    'wss:',
  ]) {
    assert.ok(
      !prodConnectSrc.split(/\s+/).includes(source),
      `production CSP excludes ${source}`
    );
  }
});

test('visitor loadServerEnv, resolveGeminiApiKey, and classifyGeminiError handle env and errors', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'festisense-vis-env-'));
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    fs.writeFileSync(path.join(tmpDir, '.env'), 'GEMINI_API_KEY=visitor-dir-key\n', 'utf8');
    loadServerEnv(tmpDir);
    assert.equal(process.env.GEMINI_API_KEY, 'visitor-dir-key');
  } finally {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  assert.equal(resolveGeminiApiKey({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }).ok, false);
  const err = classifyGeminiError({ status: 403, message: 'API_KEY_INVALID' });
  assert.equal(err.status, 502);
});

test('visitor Gemini diagnostics classify provider failures and redact sensitive content', () => {
  const cases = [
    {
      label: 'authentication',
      error: {
        name: 'ApiError',
        status: 401,
        message: JSON.stringify({
          error: {
            code: 401,
            status: 'UNAUTHENTICATED',
            message: 'API key invalid: test-secret Authorization: Bearer private-token',
          },
        }),
      },
      secretValues: ['test-secret', 'private-token'],
      expectedCode: 'UNAUTHENTICATED',
      expectedClassification: 'Gemini API authentication failed',
    },
    {
      label: 'quota',
      error: {
        name: 'ApiError',
        status: 429,
        message: JSON.stringify({
          error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded' },
        }),
      },
      secretValues: [],
      expectedCode: 'RESOURCE_EXHAUSTED',
      expectedClassification: 'temporarily rate-limited',
    },
    {
      label: 'unavailable model',
      error: {
        name: 'ApiError',
        status: 404,
        message: JSON.stringify({
          error: { code: 404, status: 'NOT_FOUND', message: 'Model was not found' },
        }),
      },
      secretValues: [],
      expectedCode: 'NOT_FOUND',
      expectedClassification: 'configured Gemini model is unavailable',
    },
    {
      label: 'API disabled',
      error: {
        name: 'ApiError',
        status: 403,
        message: JSON.stringify({
          error: {
            code: 403,
            status: 'SERVICE_DISABLED',
            message: 'Generative Language API is disabled',
          },
        }),
      },
      secretValues: [],
      expectedCode: 'SERVICE_DISABLED',
      expectedClassification: 'Gemini API is disabled',
    },
    {
      label: 'network failure',
      error: { name: 'TypeError', message: 'fetch failed', cause: { code: 'ECONNRESET' } },
      secretValues: [],
      expectedCode: 'ECONNRESET',
      expectedClassification: 'Unable to reach the Gemini API',
    },
  ];

  for (const testCase of cases) {
    const diagnostics = getGeminiErrorDiagnostics(testCase.error, testCase.secretValues);
    const classification = classifyGeminiError(testCase.error);
    assert.equal(diagnostics.name, testCase.error.name, `${testCase.label} name`);
    assert.equal(diagnostics.code, testCase.expectedCode, `${testCase.label} provider/system code`);
    assert.ok(
      classification.error.includes(testCase.expectedClassification),
      `${testCase.label} classification`
    );
    assert.ok(!diagnostics.message.includes('test-secret'));
    assert.ok(!diagnostics.message.includes('private-token'));
  }

  const request = 'Visitor request: confidential location details';
  const diagnostic = getGeminiErrorDiagnostics(
    { name: 'ApiError', status: 400, message: `Invalid request: ${request}` },
    [request]
  );
  assert.ok(!diagnostic.message.includes(request));
});

test('visitor server extracts valid Gemini Retry-After response headers', () => {
  const errorWithRetryAfter = {
    response: { headers: new Headers({ 'Retry-After': '8' }) },
  };
  assert.equal(getGeminiRetryAfter(errorWithRetryAfter), '8');
  assert.equal(
    getGeminiRetryAfter({ headers: { 'retry-after': 'Fri, 19 Dec 2026 10:00:00 GMT' } }),
    'Fri, 19 Dec 2026 10:00:00 GMT'
  );
  assert.equal(getGeminiRetryAfter({ headers: { 'retry-after': 'not-valid' } }), undefined);
});

test('/api/ai-guide uses Local Demo Mode for missing/invalid keys and Gemini when available', async () => {
  // 1. Missing key -> bundled-data response
  const missingApp = await createVisitorApp({
    env: { NODE_ENV: 'development' },
    enableStaticOrVite: false,
  });
  const missingServer = missingApp.listen(0);
  try {
    const port = (missingServer.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Where is the quietest rest zone?' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(body.localDemoMode, true);
    assert.ok(body.reply.includes('Local Demo Mode'));
    assert.ok(body.reply.includes('not live'));
  } finally {
    missingServer.close();
  }

  // 2. Invalid key -> local response without leaking key
  const fakeInvalidKey = 'visitor-invalid-key-secret';
  const invalidApp = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: fakeInvalidKey },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          throw { status: 401, message: `API key invalid: ${fakeInvalidKey}` };
        },
      },
    }),
  });
  const invalidServer = invalidApp.listen(0);
  try {
    const port = (invalidServer.address() as AddressInfo).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Where is the quietest rest zone?' }),
    });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(fakeInvalidKey));
    assert.ok(text.includes('Local Demo Mode'));
  } finally {
    invalidServer.close();
  }

  // 3. Valid key -> 200 structured response without leaking key
  const validSecret = 'visitor-valid-server-secret-abc';
  let seenModel = '';
  let seenKey = '';
  const validApp = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: validSecret },
    enableStaticOrVite: false,
    createGeminiClient: (apiKey) => {
      seenKey = apiKey;
      return {
        interactions: {
          create: async (params) => {
            seenModel = String(params.model);
            return {
              output_text: JSON.stringify({
                reply: 'North Garden Retreat is currently very quiet (38 dB) with step-free access.',
                recommendedRoute: {
                  title: 'Low-Sensory Garden Pathway',
                  destinationId: 'north-garden-retreat',
                  destinationName: 'North Garden Retreat',
                  densityLabel: 'Quiet (38 dB)',
                  distanceMeters: 120,
                  durationMinutes: 2,
                  routeMode: 'accessible',
                },
                quickReplies: ['Start step-free route', 'Find nearby restrooms'],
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
    const res = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Where is the quietest rest zone?', accessibilityMode: true }),
    });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(validSecret));
    const parsed = JSON.parse(text) as { reply: string; recommendedRoute?: { destinationId: string } };
    assert.equal(seenKey, validSecret);
    assert.equal(seenModel, 'gemini-4-hydrogen');
    assert.equal(parsed.recommendedRoute?.destinationId, 'north-garden-retreat');
  } finally {
    validServer.close();
  }
});

test('Visitor quota failure falls back and a later request recovers to Gemini', async () => {
  let attempts = 0;
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key-not-returned' },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          attempts += 1;
          if (attempts === 1) {
            throw { status: 429, message: 'Quota exceeded' };
          }
          return {
            output_text: JSON.stringify({
              reply: 'Gemini recovered.',
              quickReplies: [],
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
      fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Where is the quietest rest zone?' }),
      });

    const fallback = await request();
    assert.equal(fallback.status, 200);
    const fallbackBody = (await fallback.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(fallbackBody.localDemoMode, true);
    assert.ok(fallbackBody.reply.includes('North Garden Retreat'));
    assert.ok(fallbackBody.reply.includes('not live'));

    const recovered = await request();
    assert.equal(recovered.status, 200);
    const recoveredBody = (await recovered.json()) as { reply: string; localDemoMode?: boolean };
    assert.equal(recoveredBody.reply, 'Gemini recovered.');
    assert.equal(recoveredBody.localDemoMode, undefined);
    assert.equal(attempts, 2);
  } finally {
    server.close();
  }
});

test('Visitor quota error codes without a numeric HTTP status still return Local Demo Mode', async () => {
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key-not-returned' },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          throw {
            message: JSON.stringify({
              error: {
                status: 'RESOURCE_EXHAUSTED',
                message: 'Requests are over the quota limit.',
              },
            }),
          };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Where can I get food?' }),
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(body.localDemoMode, true);
    assert.ok(body.reply.startsWith('Local Demo Mode'));
    assert.ok(body.reply.includes('Gingerbread Food Court'));
  } finally {
    server.close();
  }
});

test('facility question receives grounded Local Demo Mode response when Gemini returns HTTP 429', async () => {
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key-not-returned' },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          throw { status: 429, message: 'Quota exceeded' };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What facilities are available at Winter Wonderland Festival?',
      }),
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(body.localDemoMode, true);
    assert.ok(body.reply.startsWith('Local Demo Mode'));
    for (const facility of [
      'Gingerbread Food Court',
      'First Aid & Medical Tent 1',
      'Accessible Restrooms',
      'Gate A',
      'Emergency Exits',
      'Ice Rink',
    ]) {
      assert.ok(body.reply.includes(facility), `fallback lists ${facility}`);
    }
    assert.ok(body.reply.includes('not live'));
  } finally {
    server.close();
  }
});

test('facility question falls back after the existing retries for Gemini HTTP 502 and 503', async () => {
  for (const status of [502, 503]) {
    let geminiAttempts = 0;
    const app = await createVisitorApp({
      env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key-not-returned' },
      enableStaticOrVite: false,
      createGeminiClient: () => ({
        interactions: {
          create: async () => {
            geminiAttempts += 1;
            throw { status, message: 'High demand' };
          },
        },
      }),
    });
    const server = app.listen(0);
    try {
      const port = (server.address() as AddressInfo).port;
      const url = `http://127.0.0.1:${port}/api/ai-guide`;
      const init: RequestInit = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'What facilities are available at Winter Wonderland Festival?',
        }),
      };
      const result = await fetchWithGeminiRetry(
        url,
        init,
        undefined,
        async () => undefined,
        fetch
      );

      assert.equal(result.response.status, status);
      assert.equal(result.retries, 2);
      assert.equal(geminiAttempts, 3);

      const fallback = await fetch(`http://127.0.0.1:${port}/api/ai-guide/demo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'What facilities are available at Winter Wonderland Festival?',
        }),
      });
      assert.equal(fallback.status, 200);
      const body = (await fallback.json()) as { reply: string; localDemoMode: boolean };
      assert.equal(body.localDemoMode, true);
      assert.ok(body.reply.includes('Gingerbread Food Court'));
      assert.ok(body.reply.includes('First Aid & Medical Tent 1'));
      assert.ok(body.reply.includes('not live'));
    } finally {
      server.close();
    }
  }
});

test('Visitor caches successful initial responses and serves local demo fallback responses', async () => {
  let attempts = 0;
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key' },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      interactions: {
        create: async () => {
          attempts += 1;
          return {
            output_text: JSON.stringify({ reply: 'Welcome.', quickReplies: [] }),
          };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const request = () =>
      fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Welcome me.' }),
      });
    const first = await request();
    const second = await request();
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(attempts, 1);

    const demo = await fetch(`http://127.0.0.1:${port}/api/ai-guide/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Find accessible restrooms', accessibilityMode: true }),
    });
    assert.equal(demo.status, 200);
    const demoBody = (await demo.json()) as {
      localDemoMode: boolean;
      recommendedRoute?: { destinationId: string };
    };
    assert.equal(demoBody.localDemoMode, true);
    assert.equal(demoBody.recommendedRoute?.destinationId, 'restrooms-central');
  } finally {
    server.close();
  }
});

test('Visitor local fallback covers facilities and attractions from bundled data', async () => {
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development' },
    enableStaticOrVite: false,
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/ai-guide/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What facilities and attractions are available?' }),
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { reply: string; localDemoMode: boolean };
    assert.equal(body.localDemoMode, true);
    for (const facility of [
      'Gingerbread Food Court',
      'First Aid & Medical Tent 1',
      'Accessible Restrooms',
      'Gate A',
      'Emergency Exits',
      'Ice Rink',
    ]) {
      assert.ok(body.reply.includes(facility), `fallback lists ${facility}`);
    }
    assert.ok(body.reply.includes('not live'));
  } finally {
    server.close();
  }
});

test('/api/ai-guide forwards temporary failure status and Retry-After', async () => {
  const app = await createVisitorApp({
    env: { NODE_ENV: 'development', GEMINI_API_KEY: 'test-key-not-logged' },
    enableStaticOrVite: false,
    createGeminiClient: () => ({
      getRetryAfter: () => '9',
      interactions: {
        create: async () => {
          throw { status: 503, message: 'High demand' };
        },
      },
    }),
  });
  const server = app.listen(0);
  try {
    const port = (server.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}/api/ai-guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Where is the quietest rest zone?' }),
    });

    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Retry-After'), '9');
    assert.equal(response.headers.get('X-Gemini-Retryable'), null);
  } finally {
    server.close();
  }
});
