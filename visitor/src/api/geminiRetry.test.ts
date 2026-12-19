import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchWithGeminiRetry } from './geminiRetry';

const requestInit: RequestInit = {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message: 'Find the quietest rest zone' }),
};

function response(
  status: number,
  error?: string,
  headers: Record<string, string> = {}
): Response {
  return new Response(error ? JSON.stringify({ error }) : '{}', {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

test('retries a temporary failure and succeeds without changing the request body', async () => {
  const responses = [response(503, 'Gemini service temporarily unavailable'), response(200)];
  const delays: number[] = [];
  const requests: Array<{ input: RequestInfo | URL; init?: RequestInit }> = [];
  const result = await fetchWithGeminiRetry(
    '/api/ai-guide',
    requestInit,
    undefined,
    async (delayMs) => {
      delays.push(delayMs);
    },
    async (input, init) => {
      requests.push({ input, init });
      return responses.shift()!;
    }
  );

  assert.equal(result.response.status, 200);
  assert.equal(result.retries, 1);
  assert.deepEqual(delays, [2_000]);
  assert.equal(requests.length, 2);
  assert.ok(requests.every((request) => request.init === requestInit));
  assert.equal(JSON.parse(requestInit.body as string).message, 'Find the quietest rest zone');
});

test('stops after two additional attempts with exponential backoff', async () => {
  const delays: number[] = [];
  let requests = 0;
  const result = await fetchWithGeminiRetry(
    '/api/ai-guide',
    requestInit,
    undefined,
    async (delayMs) => {
      delays.push(delayMs);
    },
    async () => {
      requests += 1;
      return response(requests === 1 ? 502 : 503, 'Gemini service temporarily unavailable');
    }
  );

  assert.equal(result.response.status, 503);
  assert.equal(result.retries, 2);
  assert.equal(requests, 3);
  assert.deepEqual(delays, [2_000, 4_000]);
});

test('honors Retry-After when the server provides it', async () => {
  const delays: number[] = [];
  let requests = 0;
  await fetchWithGeminiRetry(
    '/api/ai-guide',
    requestInit,
    undefined,
    async (delayMs) => {
      delays.push(delayMs);
    },
    async () => {
      requests += 1;
      return requests === 1
        ? response(503, 'High demand', { 'Retry-After': '7' })
        : response(200);
    }
  );

  assert.deepEqual(delays, [7_000]);
});

test('does not retry authentication, quota, or invalid-request responses', async () => {
  const nonRetryableResponses = [
    response(401, 'Invalid credentials'),
    response(403, 'Permission denied'),
    response(429, 'Quota exceeded'),
    response(400, 'Invalid request'),
    response(502, 'Gemini API authentication failed', { 'X-Gemini-Retryable': 'false' }),
    response(502, 'Invalid request', { 'X-Gemini-Retryable': 'false' }),
  ];

  for (const failedResponse of nonRetryableResponses) {
    let requests = 0;
    const result = await fetchWithGeminiRetry(
      '/api/ai-guide',
      requestInit,
      undefined,
      async () => {
        assert.fail('non-retryable response must not wait');
      },
      async () => {
        requests += 1;
        return failedResponse;
      }
    );

    assert.equal(result.response, failedResponse);
    assert.equal(result.retries, 0);
    assert.equal(requests, 1);
  }
});
