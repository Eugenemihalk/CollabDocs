import { waitForAuthBudget } from './auth-budget';
import { test, expect } from '@playwright/test';
test.beforeAll(async ({ request }) => {
  test.setTimeout(90000);
  await waitForAuthBudget(request, 25);
});

test('Passkey: добавление, вход без email, защита от повтора и клона, отзыв', async ({
  page,
}) => {
  test.setTimeout(90000);
  const email = `passkey-${Date.now()}-${Math.random().toString(36).slice(2)}@example.test`;
  const password = 'PasskeyBrowser123!';
  const registration = await page.request.post('/api/v1/auth/register', {
    data: { name: 'Passkey проверка', email, password },
  });
  expect(registration.status()).toBe(201);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send(
    'WebAuthn.addVirtualAuthenticator',
    {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    },
  );
  await page.goto('/app/settings');
  await page.getByLabel('Название Passkey').fill('  Тестовый ноутбук  ');
  await page
    .getByRole('button', { name: 'Добавить Passkey', exact: true })
    .click();
  await expect(
    page
      .locator('.passkey-list')
      .getByText('Тестовый ноутбук', { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: 'artifacts/passkey-settings.png',
    fullPage: true,
  });
  await page.getByTitle('Выйти', { exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.screenshot({
    path: 'artifacts/passkey-login.png',
    fullPage: true,
  });
  const verified = page.waitForResponse((response) =>
    response.url().endsWith('/auth/passkeys/verify'),
  );
  await page
    .getByRole('button', { name: 'Войти с Passkey', exact: true })
    .click();
  const success = await verified;
  expect(success.status()).toBe(200);
  const proof = success.request().postDataJSON();
  await expect(page).toHaveURL(/\/app/);
  const replay = await page.request.post('/api/v1/auth/passkeys/verify', {
    data: proof,
  });
  expect(replay.ok()).toBe(false);
  expect([400, 401]).toContain(replay.status());
  await page.request.post('/api/v1/auth/passkeys/options', { data: {} });
  const wrongChallenge = await page.request.post(
    '/api/v1/auth/passkeys/verify',
    { data: proof },
  );
  expect(wrongChallenge.ok()).toBe(false);
  const { credentials } = await cdp.send('WebAuthn.getCredentials', {
    authenticatorId,
  });
  expect(credentials).toHaveLength(1);
  expect(credentials[0].signCount).toBeGreaterThan(0);
  await cdp.send('WebAuthn.removeCredential', {
    authenticatorId,
    credentialId: credentials[0].credentialId,
  });
  await cdp.send('WebAuthn.addCredential', {
    authenticatorId,
    credential: { ...credentials[0], signCount: 0 },
  });
  await page.getByTitle('Выйти', { exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  const cloneAttempt = page.waitForResponse((response) =>
    response.url().endsWith('/auth/passkeys/verify'),
  );
  await page
    .getByRole('button', { name: 'Войти с Passkey', exact: true })
    .click();
  expect((await cloneAttempt).ok()).toBe(false);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/app/);
  await page.goto('/app/settings');
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .getByRole('button', { name: 'Удалить Passkey «Тестовый ноутбук»' })
    .click();
  await expect(page.locator('.passkey-list')).toHaveCount(0);
  await page.getByTitle('Выйти', { exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
  const revokedAttempt = page.waitForResponse((response) =>
    response.url().endsWith('/auth/passkeys/verify'),
  );
  await page
    .getByRole('button', { name: 'Войти с Passkey', exact: true })
    .click();
  expect((await revokedAttempt).ok()).toBe(false);
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('alert')).toBeVisible();
  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
  await cdp.detach();
});

test('отмена системного подтверждения сохраняет возможность входа', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.credentials, 'get', {
      configurable: true,
      value: async () => {
        throw new DOMException('User cancelled', 'NotAllowedError');
      },
    });
  });
  await page.goto('/login');
  await page
    .getByRole('button', { name: 'Войти с Passkey', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Подтверждение отменено');
  await expect(
    page.getByRole('button', { name: 'Войти с Passkey', exact: true }),
  ).toBeEnabled();
  await expect(page.getByLabel('Пароль', { exact: true })).toBeEnabled();
  await expect(page).toHaveURL(/\/login/);
});
