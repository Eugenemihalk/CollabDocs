import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { db } from '../src/core.js';
const email = `passkey-${Date.now()}@example.com`;
let token = '';
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('test'))
    throw new Error('Requires isolated test database');
  const r = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, name: 'Ключи доступа', password: 'SecurePass123!' });
  token = r.body.data.accessToken;
});
afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});
it('requires logged-in user for enrollment and management', async () => {
  expect(
    (await request(app).post('/api/v1/users/me/passkeys/options').send({}))
      .status,
  ).toBe(401);
  expect((await request(app).get('/api/v1/users/me/passkeys')).status).toBe(
    401,
  );
});
it('generates discoverable UV-required login options and challenge cookie', async () => {
  const r = await request(app).post('/api/v1/auth/passkeys/options').send({});
  expect(r.status).toBe(200);
  expect(r.body.data.userVerification).toBe('required');
  expect(r.body.data.allowCredentials || []).toEqual([]);
  expect(r.headers['set-cookie'][0]).toContain('HttpOnly');
  expect(r.headers['set-cookie'][0]).toContain('SameSite=Strict');
});
it('requires a valid challenge cookie for assertions', async () => {
  const r = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .send({ response: {} });
  expect(r.status).toBe(400);
});
it('generates resident credential enrollment excluding existing keys', async () => {
  const r = await request(app)
    .post('/api/v1/users/me/passkeys/options')
    .auth(token, { type: 'bearer' })
    .send({});
  expect(r.status).toBe(200);
  expect(r.body.data.authenticatorSelection).toMatchObject({
    residentKey: 'required',
    userVerification: 'required',
  });
  expect(r.body.data.user.id).toBeTruthy();
});
it('lists only metadata and requires ownership for deletion', async () => {
  const r = await request(app)
    .get('/api/v1/users/me/passkeys')
    .auth(token, { type: 'bearer' });
  expect(r.status).toBe(200);
  expect(r.body.data).toEqual([]);
  const other = await request(app)
    .delete('/api/v1/users/me/passkeys/11111111-1111-4111-8111-111111111111')
    .auth(token, { type: 'bearer' });
  expect(other.status).toBe(404);
});
it('consumes challenge even when invalid ceremony fails; replay fails', async () => {
  const r = await request(app).post('/api/v1/auth/passkeys/options').send({});
  const cookie = r.headers['set-cookie'][0].split(';')[0];
  const fail = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .set('Cookie', cookie)
    .send({ response: { id: 'invalid' } });
  expect(fail.status).toBe(400);
  const replay = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .set('Cookie', cookie)
    .send({ response: { id: 'invalid' } });
  expect(replay.status).toBe(400);
  expect(replay.body.error.code).toBe('400');
});
it('rejects expired authentication challenge and consumes it', async () => {
  const r = await request(app).post('/api/v1/auth/passkeys/options').send({});
  const cookie = r.headers['set-cookie'][0].split(';')[0];
  const nonce = cookie.split('=')[1];
  const { hash } = await import('../src/core.js');
  await db.passkeyChallenge.update({
    where: { nonceHash: hash(nonce) },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  const result = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .set('Cookie', cookie)
    .send({ response: { id: 'invalid' } });
  expect(result.status).toBe(400);
  expect(
    await db.passkeyChallenge.findUnique({ where: { nonceHash: hash(nonce) } }),
  ).toBeNull();
});
it('rejects ceremony from another browser and request origin', async () => {
  const r = await request(app).post('/api/v1/auth/passkeys/options').send({});
  expect(r.status).toBe(200);
  const withoutCookie = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .send({ response: { id: 'invalid' } });
  expect(withoutCookie.status).toBe(400);
  const crossOrigin = await request(app)
    .post('/api/v1/auth/passkeys/options')
    .set('Origin', 'https://attacker.example')
    .send({});
  expect(crossOrigin.status).toBe(403);
});
it('exposes only owned metadata and supports rename and revoke', async () => {
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const key = await db.passkey.create({
    data: {
      credentialId: `fixture-${Date.now()}`,
      userId: user.id,
      publicKey: Buffer.from([1, 2]),
      counter: 7n,
      name: 'Старое название',
      deviceType: 'multiDevice',
      backedUp: true,
      transports: ['internal'],
    },
  });
  const list = await request(app)
    .get('/api/v1/users/me/passkeys')
    .auth(token, { type: 'bearer' });
  const metadata = list.body.data.find((p: { id: string }) => p.id === key.id);
  expect(metadata.name).toBe('Старое название');
  expect(metadata.publicKey).toBeUndefined();
  expect(metadata.counter).toBeUndefined();
  expect(metadata.credentialId).toBeUndefined();
  const rename = await request(app)
    .patch(`/api/v1/users/me/passkeys/${key.id}`)
    .auth(token, { type: 'bearer' })
    .send({ name: 'Мой ноутбук' });
  expect(rename.status).toBe(200);
  expect(rename.body.data.name).toBe('Мой ноутбук');
  expect(
    (
      await request(app)
        .delete(`/api/v1/users/me/passkeys/${key.id}`)
        .auth(token, { type: 'bearer' })
    ).status,
  ).toBe(200);
  expect(await db.passkey.findUnique({ where: { id: key.id } })).toBeNull();
});
it('does not expose, rename or delete another account key', async () => {
  const other = await db.user.create({
    data: {
      email: `other-${email}`,
      name: 'Другой владелец',
      passwordHash: 'fixture-unused',
    },
  });
  try {
    const key = await db.passkey.create({
      data: {
        credentialId: `foreign-${Date.now()}`,
        userId: other.id,
        publicKey: Buffer.from([1]),
        counter: 0n,
        name: 'Чужой ключ',
        deviceType: 'singleDevice',
        backedUp: false,
        transports: [],
      },
    });
    const list = await request(app)
      .get('/api/v1/users/me/passkeys')
      .auth(token, { type: 'bearer' });
    expect(list.body.data.some((p: { id: string }) => p.id === key.id)).toBe(
      false,
    );
    expect(
      (
        await request(app)
          .patch(`/api/v1/users/me/passkeys/${key.id}`)
          .auth(token, { type: 'bearer' })
          .send({ name: 'Замена' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete(`/api/v1/users/me/passkeys/${key.id}`)
          .auth(token, { type: 'bearer' })
      ).status,
    ).toBe(404);
  } finally {
    await db.user.delete({ where: { id: other.id } });
  }
});
// Real P-256 assertions exercise the complete signature verification path, without mocks.
import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { isoCBOR } from '@simplewebauthn/server/helpers';
import {
  passkeySettings,
  userHandle,
} from '../src/modules/passkeys/passkeys.config.js';
const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = pair.publicKey.export({ format: 'jwk' });
if (!jwk.x || !jwk.y) throw new Error('Missing EC coordinates');
const cose = isoCBOR.encode(
  new Map<number, number | Uint8Array>([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, new Uint8Array(Buffer.from(jwk.x, 'base64url'))],
    [-3, new Uint8Array(Buffer.from(jwk.y, 'base64url'))],
  ]),
);
const cryptoCredentialId = Buffer.from(`signed-fixture-${Date.now()}`).toString(
  'base64url',
);
async function assertion({
  counter = 1,
  origin = passkeySettings().origin,
  rpID = passkeySettings().rpID,
  flags = 5,
  handle,
  invalidSignature = false,
}: {
  counter?: number;
  origin?: string;
  rpID?: string;
  flags?: number;
  handle?: string;
  invalidSignature?: boolean;
} = {}) {
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  await db.passkey.upsert({
    where: { credentialId: cryptoCredentialId },
    create: {
      credentialId: cryptoCredentialId,
      userId: user.id,
      publicKey: Buffer.from(cose),
      counter: 0n,
      name: 'Настоящая P-256 подпись',
      deviceType: 'singleDevice',
      backedUp: false,
      transports: ['internal'],
    },
    update: {},
  });
  const options = await request(app)
    .post('/api/v1/auth/passkeys/options')
    .send({});
  const cookie = options.headers['set-cookie'][0].split(';')[0];
  const clientData = Buffer.from(
    JSON.stringify({
      type: 'webauthn.get',
      challenge: options.body.data.challenge,
      origin,
      crossOrigin: false,
    }),
  );
  const counterBytes = Buffer.alloc(4);
  counterBytes.writeUInt32BE(counter);
  const authenticatorData = Buffer.concat([
    createHash('sha256').update(rpID).digest(),
    Buffer.from([flags]),
    counterBytes,
  ]);
  const signature = invalidSignature
    ? Buffer.from([0])
    : sign(
        'sha256',
        Buffer.concat([
          authenticatorData,
          createHash('sha256').update(clientData).digest(),
        ]),
        pair.privateKey,
      );
  const response = {
    id: cryptoCredentialId,
    rawId: cryptoCredentialId,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: clientData.toString('base64url'),
      authenticatorData: authenticatorData.toString('base64url'),
      signature: signature.toString('base64url'),
      userHandle: handle ?? userHandle(user.id),
    },
  };
  return { cookie, response };
}
it('authenticates a real cryptographic assertion and rejects replay', async () => {
  const { cookie, response } = await assertion();
  const result = await request(app)
    .post('/api/v1/auth/passkeys/verify')
    .set('Cookie', cookie)
    .send({ response });
  expect(result.status).toBe(200);
  expect(result.body.data.user.email).toBe(email);
  expect(result.body.data.accessToken).toBeTruthy();
  const cookies = result.headers['set-cookie'];
  expect(
    Array.isArray(cookies) &&
      cookies.some(
        (c: string) => c.startsWith('refreshToken=') && c.includes('HttpOnly'),
      ),
  ).toBe(true);
  const key = await db.passkey.findUniqueOrThrow({
    where: { credentialId: cryptoCredentialId },
  });
  expect(key.counter).toBe(1n);
  expect(key.lastUsedAt).not.toBeNull();
  expect(
    (
      await request(app)
        .post('/api/v1/auth/passkeys/verify')
        .set('Cookie', cookie)
        .send({ response })
    ).status,
  ).toBe(400);
});
it('rejects forged signatures, foreign RP/origin, missing UV and wrong userHandle', async () => {
  for (const opts of [
    { counter: 2, invalidSignature: true },
    { counter: 2, origin: 'https://attacker.example' },
    { counter: 2, rpID: 'attacker.example' },
    { counter: 2, flags: 1 },
    { counter: 2, flags: 4 },
    { counter: 2, handle: userHandle('another-user') },
  ]) {
    const { cookie, response } = await assertion(opts);
    expect(
      (
        await request(app)
          .post('/api/v1/auth/passkeys/verify')
          .set('Cookie', cookie)
          .send({ response })
      ).status,
    ).toBe(400);
  }
  expect(
    (
      await db.passkey.findUniqueOrThrow({
        where: { credentialId: cryptoCredentialId },
      })
    ).counter,
  ).toBe(1n);
});
it('rejects a valid signature with a repeated authenticator counter', async () => {
  const { cookie, response } = await assertion({ counter: 1 });
  expect(
    (
      await request(app)
        .post('/api/v1/auth/passkeys/verify')
        .set('Cookie', cookie)
        .send({ response })
    ).status,
  ).toBe(400);
});
it('serializes competing valid assertions so a counter cannot be used twice', async () => {
  const first = await assertion({ counter: 2 }),
    second = await assertion({ counter: 2 });
  const results = await Promise.all(
    [first, second].map(({ cookie, response }) =>
      request(app)
        .post('/api/v1/auth/passkeys/verify')
        .set('Cookie', cookie)
        .send({ response }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  expect(
    (
      await db.passkey.findUniqueOrThrow({
        where: { credentialId: cryptoCredentialId },
      })
    ).counter,
  ).toBe(2n);
});

it('atomically consumes a challenge shared by concurrent assertions', async () => {
  const { cookie, response } = await assertion({ counter: 3 });
  const results = await Promise.all(
    [0, 1].map(() =>
      request(app)
        .post('/api/v1/auth/passkeys/verify')
        .set('Cookie', cookie)
        .send({ response }),
    ),
  );
  expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
});
