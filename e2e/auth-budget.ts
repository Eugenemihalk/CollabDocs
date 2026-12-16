import type { APIRequestContext } from '@playwright/test';
/** Respect the real production IP limiter instead of disabling it for E2E. */
export async function waitForAuthBudget(
  request: APIRequestContext,
  minimum: number,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await request.post('/api/v1/auth/passkeys/options', {
      data: {},
    });
    if (!response.ok() && response.status() !== 429)
      throw new Error(`Passkey options unavailable: HTTP ${response.status()}`);
    const headers = response.headers();
    const remaining = Number(headers['x-ratelimit-remaining']);
    const reset = Number(headers['x-ratelimit-reset']) * 1000;
    if (!Number.isFinite(remaining) || !Number.isFinite(reset))
      throw new Error('Production auth rate-limit headers are missing');
    if (response.ok() && remaining >= minimum) return;
    const delay = Math.max(1000, reset - Date.now() + 1000);
    if (delay > 65000)
      throw new Error('Unexpected auth rate-limit reset interval');
    console.info(
      `E2E: ожидаем ${Math.ceil(delay / 1000)} с до восстановления квоты авторизации (${remaining} осталось).`,
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  throw new Error('Auth budget is occupied by another active test run');
}
