import { test, expect } from '@playwright/test';
test('восстановление пароля через Mailpit и одноразовую ссылку', async ({
  page,
  request,
}) => {
  const email = `recovery-${Date.now()}@example.com`;
  const registration = await page.request.post('/api/v1/auth/register', {
    data: {
      email,
      name: 'Восстановление доступа',
      password: 'OriginalPassword123!',
    },
  });
  expect(registration.status()).toBe(201);
  await page.goto('/forgot-password');
  await page.getByLabel('Электронная почта').fill(email);
  await page
    .getByRole('button', { name: 'Отправить письмо', exact: true })
    .click();
  await expect(page).toHaveURL(/\/login/);
  let resetUrl = '';
  await expect
    .poll(async () => {
      const response = await request.get(
        'http://localhost:8025/api/v1/messages',
      );
      const inbox = (await response.json()) as {
        messages: { To: { Address: string }[]; Snippet: string }[];
      };
      resetUrl =
        inbox.messages.find((message) =>
          message.To.some((to) => to.Address === email),
        )?.Snippet || '';
      return resetUrl.includes('/reset-password?token=');
    })
    .toBe(true);
  await page.goto(resetUrl);
  await page.getByLabel('Пароль', { exact: true }).fill('ChangedPassword123!');
  await page.getByLabel('Повторите пароль').fill('ChangedPassword123!');
  await page
    .getByRole('button', { name: 'Сохранить пароль', exact: true })
    .click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill('ChangedPassword123!');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/app/);
  const token = new URL(resetUrl).searchParams.get('token');
  expect(
    (
      await page.request.post('/api/v1/auth/reset-password', {
        data: { token, password: 'AnotherPassword123!' },
      })
    ).status(),
  ).toBe(400);
});
