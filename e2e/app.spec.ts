import { test, expect } from '@playwright/test';
test('регистрация открывает настоящее рабочее пространство', async ({
  page,
}) => {
  await page.goto('/register');
  await page.getByLabel('Ваше имя').fill('Проверка браузера');
  await page
    .getByLabel('Электронная почта')
    .fill(`browser-${Date.now()}@example.com`);
  await page.getByLabel('Пароль', { exact: true }).fill('BrowserTest123!');
  await page.getByLabel('Повторите пароль').fill('BrowserTest123!');
  await page
    .getByRole('button', { name: 'Создать аккаунт', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app/);
  await expect(page.getByText('Мои документы', { exact: true })).toBeVisible();
});
test('защищённая страница требует авторизацию', async ({ page }) => {
  await page.goto('/app/documents');
  await expect(page).toHaveURL(/\/login/);
  await expect(
    page.getByRole('heading', { name: 'С возвращением' }),
  ).toBeVisible();
});
test('мобильная landing позволяет перейти к регистрации', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /Хорошие идеи/ }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: /Создать рабочее пространство/ })
    .click();
  await expect(page).toHaveURL(/\/register/);
});

async function registerAndCreate(page: import('@playwright/test').Page) {
  await page.goto('/register');
  await page.getByLabel('Ваше имя').fill('Автор сценария');
  await page
    .getByLabel('Электронная почта')
    .fill(
      `author-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
    );
  await page.getByLabel('Пароль', { exact: true }).fill('BrowserTest123!');
  await page.getByLabel('Повторите пароль').fill('BrowserTest123!');
  await page
    .getByRole('button', { name: 'Создать аккаунт', exact: true })
    .click();
  await expect(page).toHaveURL(/\/app/);
  await page
    .getByRole('button', { name: 'Новый документ', exact: true })
    .click();
  await expect(page).toHaveURL(/\/documents\//);
  await expect(page.locator('.tiptap')).toBeVisible();
}
test('комментарий сохраняется после перезагрузки', async ({ page }) => {
  await registerAndCreate(page);
  await page.getByTitle('Комментарии', { exact: true }).click();
  await page
    .getByPlaceholder('Напишите комментарий…')
    .fill('Проверьте формулировку цели');
  await page.getByRole('button', { name: 'Отправить', exact: true }).click();
  await expect(
    page.getByText('Проверьте формулировку цели', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByTitle('Комментарии', { exact: true }).click();
  await expect(
    page.getByText('Проверьте формулировку цели', { exact: true }),
  ).toBeVisible();
});
test('именованная версия создаётся и восстанавливается', async ({ page }) => {
  await registerAndCreate(page);
  await page.locator('.tiptap').fill('Исходный текст');
  await waitForSaved(page, 'Исходный текст');
  await page.getByTitle('История версий', { exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept('Контрольный этап'));
  await page
    .getByRole('button', { name: 'Сохранить версию', exact: true })
    .click();
  await expect(
    page.getByText('Контрольный этап', { exact: true }),
  ).toBeVisible();
  await page.locator('.tiptap').fill('Изменённый текст');
  await waitForSaved(page, 'Изменённый текст');
  page.once('dialog', (dialog) => dialog.accept());
  await page
    .locator('.panelitem')
    .filter({ hasText: 'Контрольный этап' })
    .getByRole('button', { name: 'Восстановить', exact: true })
    .click();
  await expect(page.locator('.tiptap')).toContainText('Исходный текст');
});
test('корзина восстанавливает удалённый документ через реальный API', async ({
  page,
}) => {
  await registerAndCreate(page);
  const id = page.url().split('/').pop();
  // Получаем access token из реальной refresh-сессии; cookie изолированы контекстом теста.
  const refresh = await page.request.post('/api/v1/auth/refresh');
  expect(refresh.ok()).toBeTruthy();
  const { data } = (await refresh.json()) as { data: { accessToken: string } };
  const headers = { authorization: `Bearer ${data.accessToken}` };
  expect(
    (await page.request.delete(`/api/v1/documents/${id}`, { headers })).ok(),
  ).toBeTruthy();
  const trash = await page.request.get('/api/v1/documents?filter=trash', {
    headers,
  });
  expect(
    ((await trash.json()) as { data: { id: string }[] }).data.some(
      (doc) => doc.id === id,
    ),
  ).toBeTruthy();
  expect(
    (
      await page.request.post(`/api/v1/documents/${id}/restore`, { headers })
    ).ok(),
  ).toBeTruthy();
  expect(
    (await page.request.get(`/api/v1/documents/${id}`, { headers })).ok(),
  ).toBeTruthy();
});

async function waitForSaved(
  page: import('@playwright/test').Page,
  text: string,
) {
  const refresh = await page.request.post('/api/v1/auth/refresh');
  expect(refresh.ok()).toBeTruthy();
  const { data } = (await refresh.json()) as { data: { accessToken: string } };
  const id = page.url().split('/').pop();
  await expect
    .poll(
      async () => {
        const response = await page.request.get(`/api/v1/documents/${id}`, {
          headers: { authorization: `Bearer ${data.accessToken}` },
        });
        return ((await response.json()) as { data: { preview: string } }).data
          .preview;
      },
      { timeout: 10000 },
    )
    .toContain(text);
}

test('заголовок редактируется на листе и сохраняется после перезагрузки', async ({
  page,
}) => {
  await registerAndCreate(page);
  const heading = page.getByRole('textbox', {
    name: 'Заголовок документа',
    exact: true,
  });
  await heading.fill('План совместной работы');
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' &&
      /\/api\/v1\/documents\/[^/]+$/.test(response.url()),
  );
  await heading.press('Enter');
  expect((await saved).ok()).toBe(true);
  await expect(
    page.getByRole('textbox', { name: 'Название документа', exact: true }),
  ).toHaveValue('План совместной работы');
  await page.reload();
  await expect(heading).toHaveValue('План совместной работы');
  await heading.fill('Отменённое название');
  await heading.press('Escape');
  await expect(heading).toHaveValue('План совместной работы');
  await heading.fill('   ');
  await page.locator('.tiptap').click();
  await expect(heading).toHaveValue('План совместной работы');
  await page.reload();
  await expect(heading).toHaveValue('План совместной работы');
});

test('мобильное боковое меню закрывается кнопкой, снаружи и после перехода', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await registerAndCreate(page);
  await page.getByTitle('К документам', { exact: true }).click();
  const menu = page.getByRole('button', { name: 'Меню', exact: true });
  const sidebar = page.getByRole('dialog', { name: 'Навигация', exact: true });
  await menu.click();
  await expect(sidebar).toBeVisible();
  await sidebar
    .getByRole('button', { name: 'Закрыть меню', exact: true })
    .click();
  await expect(sidebar).toHaveCount(0);
  await expect(menu).toBeFocused();
  await menu.click();
  await page.mouse.click(375, 350);
  await expect(sidebar).toHaveCount(0);
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(sidebar).toHaveCount(0);
  await menu.click();
  await sidebar.getByRole('link', { name: 'Настройки', exact: true }).click();
  await expect(page).toHaveURL(/\/app\/settings/);
  await expect(sidebar).toHaveCount(0);
});
