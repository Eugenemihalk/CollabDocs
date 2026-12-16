import { test, expect, type Locator } from '@playwright/test';
async function documentText(locator: Locator) {
  return locator.evaluate((element) => {
    const clone = element.cloneNode(true) as HTMLElement;
    clone
      .querySelectorAll('.collaboration-carets__caret')
      .forEach((caret) => caret.remove());
    return clone.textContent || '';
  });
}
test('два участника объединяют правки, роль отзывается, текст сохраняется', async ({
  browser,
}) => {
  const baseURL = process.env.E2E_URL ?? 'http://localhost:5173';
  const owner = await browser.newContext({ baseURL });
  const colleague = await browser.newContext({ baseURL });
  try {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const password = 'CollaborativeTest123!';
    const users = [];
    for (const [index, context] of [owner, colleague].entries()) {
      const email = `realtime-${index}-${suffix}@example.com`;
      const response = await context.request.post('/api/v1/auth/register', {
        data: { email, name: index ? 'Редактор' : 'Владелец', password },
      });
      expect(response.status()).toBe(201);
      const result = (await response.json()) as {
        data: { accessToken: string; user: { id: string } };
      };
      users.push({ ...result.data, email });
    }
    const headers = { authorization: `Bearer ${users[0].accessToken}` };
    const created = await owner.request.post('/api/v1/documents', {
      headers,
      data: { title: 'Синхронизация двух авторов' },
    });
    expect(created.status()).toBe(201);
    const { data: doc } = (await created.json()) as { data: { id: string } };
    expect(
      (
        await owner.request.post(`/api/v1/documents/${doc.id}/members`, {
          headers,
          data: { email: users[1].email, role: 'EDITOR' },
        })
      ).ok(),
    ).toBeTruthy();
    const a = await owner.newPage(),
      b = await colleague.newPage();
    await Promise.all([
      a.goto(`/documents/${doc.id}`),
      b.goto(`/documents/${doc.id}`),
    ]);
    const textA = a.locator('.tiptap'),
      textB = b.locator('.tiptap');
    await expect(textA).toBeVisible();
    await expect(textB).toBeVisible();
    await textA.fill('Начало ');
    await expect(textB).toContainText('Начало');
    await textA.click();
    await textA.press('End');
    await textB.click();
    await textB.press('End');
    await Promise.all([
      textA.pressSequentially('ААА', { delay: 50 }),
      textB.pressSequentially('БББ', { delay: 50 }),
    ]);
    await expect
      .poll(async () => {
        const av = await documentText(textA),
          bv = await documentText(textB);
        return av === bv ? 'equal' : JSON.stringify({ a: av, b: bv });
      })
      .toBe('equal');
    await expect
      .poll(async () => ((await documentText(textA)).match(/А/g) || []).length)
      .toBe(3);
    await expect
      .poll(async () => ((await documentText(textA)).match(/Б/g) || []).length)
      .toBe(3);
    const combined = await documentText(textA);
    await expect
      .poll(
        async () => {
          const r = await owner.request.get(`/api/v1/documents/${doc.id}`, {
            headers,
          });
          return ((await r.json()) as { data: { preview: string } }).data
            .preview;
        },
        { timeout: 10000 },
      )
      .toContain(combined.trim());
    await a.reload();
    await expect.poll(() => documentText(a.locator('.tiptap'))).toBe(combined);
    expect(
      (
        await owner.request.patch(
          `/api/v1/documents/${doc.id}/members/${users[1].user.id}`,
          { headers, data: { role: 'VIEWER' } },
        )
      ).ok(),
    ).toBeTruthy();
    await expect(b.locator('.tiptap')).toHaveAttribute(
      'contenteditable',
      'false',
    );
    await expect(
      b.getByRole('textbox', { name: 'Заголовок документа', exact: true }),
    ).toHaveAttribute('readonly', '');
    expect(
      (
        await owner.request.delete(
          `/api/v1/documents/${doc.id}/members/${users[1].user.id}`,
          { headers },
        )
      ).ok(),
    ).toBeTruthy();
    await expect(
      b.getByText('Документ недоступен.', { exact: false }),
    ).toBeVisible();
  } finally {
    await owner.close();
    await colleague.close();
  }
});
