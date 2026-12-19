const MAX_RETRIES = 2;
const INITIAL_RETRY_DELAY_MS = 2_000;

export interface GeminiRetryResult {
  response: Response;
  retries: number;
}

function retryAfterDelayMs(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }

  const seconds = Number(value.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1_000);
  }

  const retryAt = Date.parse(value);
  if (Number.isNaN(retryAt)) {
    return undefined;
  }
  return Math.max(0, retryAt - Date.now());
}

async function shouldRetry(response: Response): Promise<boolean> {
  if (response.status !== 502 && response.status !== 503) {
    return false;
  }
  if (response.headers.get('X-Gemini-Retryable') === 'false') {
    return false;
  }

  const body: unknown = await response
    .clone()
    .json()
    .catch(() => undefined);
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return true;
  }

  const error = body.error;
  return !(
    typeof error === 'string' &&
    /authentication|unauthorized|permission denied|invalid request|quota|rate.?limit|api is disabled|not configured/i.test(error)
  );
}

export async function fetchWithGeminiRetry(
  input: RequestInfo | URL,
  init: RequestInit,
  onRetry: (attempt: number) => void = () => undefined,
  wait: (delayMs: number) => Promise<void> = (delayMs) =>
    new Promise((resolve) => setTimeout(resolve, delayMs)),
  fetcher: typeof fetch = fetch
): Promise<GeminiRetryResult> {
  let retries = 0;

  while (true) {
    const response = await fetcher(input, init);
    if (retries >= MAX_RETRIES || !(await shouldRetry(response))) {
      return { response, retries };
    }

    retries += 1;
    onRetry(retries);
    const defaultDelay = INITIAL_RETRY_DELAY_MS * 2 ** (retries - 1);
    await wait(retryAfterDelayMs(response.headers.get('Retry-After')) ?? defaultDelay);
  }
}
