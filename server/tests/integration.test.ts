import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/core.js';
const email = `test-${Date.now()}@collabdocs.local`;
let token = '';
let id = '';
let folderId = '';
let refresh = '';
let otherToken = '';
let otherId = '';
const otherEmail = `other-${Date.now()}@collabdocs.local`;
beforeAll(() => {
  if (!process.env.DATABASE_URL?.includes('test'))
    throw new Error(
      'Integration tests require isolated database with test in DATABASE_URL',
    );
});
afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: [email, otherEmail] } } });
  await db.$disconnect();
});
describe.sequential('API integration', () => {
  it('registers user and issues HttpOnly refresh cookie', async () => {
    const r = await request(app).post('/api/v1/auth/register').send({
      email,
      name: 'Тестовый пользователь',
      password: 'SecureTest123!',
    });
    expect(r.status).toBe(201);
    token = r.body.data.accessToken;
    refresh = r.headers['set-cookie'][0].split(';')[0];
    expect(r.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(r.body.data.user.passwordHash).toBeUndefined();
  });
  it('rejects invalid credentials', async () => {
    const r = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'WrongPass123!' });
    expect(r.status).toBe(401);
  });
  it('rotates refresh token', async () => {
    const r = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refresh);
    expect(r.status).toBe(200);
    const old = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refresh);
    expect(old.status).toBe(401);
    token = r.body.data.accessToken;
  });
  it('creates folder', async () => {
    const r = await request(app)
      .post('/api/v1/folders')
      .auth(token, { type: 'bearer' })
      .send({ name: 'Тестовая папка' });
    expect(r.status).toBe(201);
    folderId = r.body.data.id;
  });
  it('prevents cyclic folder nesting', async () => {
    const r = await request(app)
      .patch(`/api/v1/folders/${folderId}`)
      .auth(token, { type: 'bearer' })
      .send({ parentId: folderId });
    expect(r.status).toBe(400);
  });
  it('creates document', async () => {
    const r = await request(app)
      .post('/api/v1/documents')
      .auth(token, { type: 'bearer' })
      .send({ title: 'Документ тестирования', folderId });
    expect(r.status).toBe(201);
    id = r.body.data.id;
  });
  it('lists documents with role', async () => {
    const r = await request(app)
      .get('/api/v1/documents')
      .auth(token, { type: 'bearer' });
    expect(
      r.body.data.some(
        (d: { id: string; role: string }) => d.id === id && d.role === 'OWNER',
      ),
    ).toBe(true);
  });
  it('renames document', async () => {
    const r = await request(app)
      .patch(`/api/v1/documents/${id}`)
      .auth(token, { type: 'bearer' })
      .send({ title: 'Новое название' });
    expect(r.body.data.title).toBe('Новое название');
  });
  it('creates and resolves comment', async () => {
    const r = await request(app)
      .post(`/api/v1/documents/${id}/comments`)
      .auth(token, { type: 'bearer' })
      .send({ content: 'Проверяем обсуждение' });
    expect(r.status).toBe(201);
    const resolved = await request(app)
      .patch(`/api/v1/documents/${id}/comments/${r.body.data.id}`)
      .auth(token, { type: 'bearer' })
      .send({ resolved: true });
    expect(resolved.body.data.resolved).toBe(true);
  });
  it('creates and restores named version', async () => {
    const v = await request(app)
      .post(`/api/v1/documents/${id}/versions`)
      .auth(token, { type: 'bearer' })
      .send({ name: 'Версия теста' });
    expect(v.status).toBe(201);
    const r = await request(app)
      .post(`/api/v1/documents/${id}/versions/${v.body.data.id}/restore`)
      .auth(token, { type: 'bearer' });
    expect(r.body.data.generation).toBe(1);
  });
  it('prevents access to private documents', async () => {
    const r = await request(app).post('/api/v1/auth/register').send({
      email: otherEmail,
      name: 'Другой участник',
      password: 'SecureTest123!',
    });
    otherToken = r.body.data.accessToken;
    otherId = r.body.data.user.id;
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
      ).status,
    ).toBe(403);
  });
  it('enforces viewer role', async () => {
    expect(
      (
        await request(app)
          .post(`/api/v1/documents/${id}/members`)
          .auth(token, { type: 'bearer' })
          .send({ email: otherEmail, role: 'VIEWER' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
          .send({ title: 'Чужое изменение' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/v1/documents/${id}/comments`)
          .auth(otherToken, { type: 'bearer' })
          .send({ content: 'Нельзя' })
      ).status,
    ).toBe(403);
  });
  it('enforces commenter role and revokes member access', async () => {
    await request(app)
      .patch(`/api/v1/documents/${id}/members/${otherId}`)
      .auth(token, { type: 'bearer' })
      .send({ role: 'COMMENTER' });
    expect(
      (
        await request(app)
          .post(`/api/v1/documents/${id}/comments`)
          .auth(otherToken, { type: 'bearer' })
          .send({ content: 'Можно обсудить' })
      ).status,
    ).toBe(201);
    expect(
      (
        await request(app)
          .patch(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
          .send({ title: 'Нельзя' })
      ).status,
    ).toBe(403);
    await request(app)
      .delete(`/api/v1/documents/${id}/members/${otherId}`)
      .auth(token, { type: 'bearer' });
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
      ).status,
    ).toBe(403);
  });
  it('accepts invitation and enforces editor ownership limits', async () => {
    const inv = await request(app)
      .post(`/api/v1/documents/${id}/invitations`)
      .auth(token, { type: 'bearer' })
      .send({ email: otherEmail, role: 'EDITOR' });
    expect(inv.status).toBe(200);
    const accepted = await request(app)
      .post(`/api/v1/invitations/${inv.body.data.token}/accept`)
      .auth(otherToken, { type: 'bearer' });
    expect(accepted.status).toBe(200);
    expect(
      (
        await request(app)
          .patch(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
          .send({ title: 'Редактор меняет название' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .delete(`/api/v1/documents/${id}`)
          .auth(otherToken, { type: 'bearer' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/v1/documents/${id}/invitations`)
          .auth(otherToken, { type: 'bearer' })
          .send({ role: 'VIEWER' })
      ).status,
    ).toBe(403);
  });
  it('lists and marks private notifications', async () => {
    const r = await request(app)
      .get('/api/v1/notifications')
      .auth(otherToken, { type: 'bearer' });
    expect(r.status).toBe(200);
    expect(r.body.data.length).toBeGreaterThan(0);
    expect(
      (
        await request(app)
          .post('/api/v1/notifications/read-all')
          .auth(otherToken, { type: 'bearer' })
      ).status,
    ).toBe(200);
    const read = await request(app)
      .get('/api/v1/notifications')
      .auth(otherToken, { type: 'bearer' });
    expect(read.body.data.every((n: { read: boolean }) => n.read)).toBe(true);
  });
  it('toggles favorite', async () => {
    const r = await request(app)
      .post(`/api/v1/documents/${id}/favorite`)
      .auth(token, { type: 'bearer' });
    expect(r.body.data.favorite).toBe(true);
  });
  it('soft deletes and restores', async () => {
    expect(
      (
        await request(app)
          .delete(`/api/v1/documents/${id}`)
          .auth(token, { type: 'bearer' })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/v1/documents/${id}`)
          .auth(token, { type: 'bearer' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/v1/documents/${id}/restore`)
          .auth(token, { type: 'bearer' })
      ).status,
    ).toBe(200);
  });
  it('rejects unauthenticated requests', async () => {
    expect((await request(app).get('/api/v1/documents')).status).toBe(401);
  });
});
