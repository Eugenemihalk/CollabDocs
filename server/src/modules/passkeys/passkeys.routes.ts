import type { Router, Request, Response } from 'express';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
} from '@simplewebauthn/server';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { db, hash, randomToken, ApiError } from '../../core.js';
import { ok, uid } from '../../services.js';
import { issueSession } from '../auth/auth.routes.js';
import { passkeySettings, assertUserHandle } from './passkeys.config.js';
const lifetime = 5 * 60 * 1000;
type Purpose = 'registration' | 'authentication';
const cookieName = (purpose: Purpose) => `passkey_${purpose}`;
function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: passkeySettings().secure,
    path: '/api/v1',
    maxAge: lifetime,
  };
}
async function challenge(
  res: Response,
  purpose: Purpose,
  value: string,
  userId?: string,
) {
  const nonce = randomToken();
  await db.passkeyChallenge.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  await db.passkeyChallenge.create({
    data: {
      nonceHash: hash(nonce),
      challenge: value,
      purpose,
      userId,
      expiresAt: new Date(Date.now() + lifetime),
    },
  });
  res.cookie(cookieName(purpose), nonce, cookieOptions());
}
async function consume(
  req: Request,
  res: Response,
  purpose: Purpose,
  userId?: string,
) {
  const nonce = req.cookies[cookieName(purpose)];
  res.clearCookie(cookieName(purpose), cookieOptions());
  if (typeof nonce !== 'string' || nonce.length !== 64)
    throw new ApiError(400, 'Запрос ключа доступа истёк. Повторите попытку');
  const stored = await db.passkeyChallenge.findUnique({
    where: { nonceHash: hash(nonce) },
  });
  if (!stored)
    throw new ApiError(400, 'Запрос ключа доступа истёк. Повторите попытку');
  // Commit consumption before cryptographic verification: even failed attempts cannot replay.
  const consumed = await db.passkeyChallenge.deleteMany({
    where: { id: stored.id },
  });
  if (
    consumed.count !== 1 ||
    stored.expiresAt <= new Date() ||
    stored.purpose !== purpose ||
    stored.userId !== (userId ?? null)
  )
    throw new ApiError(400, 'Запрос ключа доступа недействителен');
  return stored.challenge;
}
const nameSchema = z.string().trim().min(1).max(80);
const metadata = {
  id: true,
  name: true,
  createdAt: true,
  lastUsedAt: true,
  deviceType: true,
  backedUp: true,
} as const;
function verificationFailure(error: unknown): never {
  if (error instanceof ApiError) throw error;
  throw new ApiError(
    400,
    'Не удалось подтвердить ключ доступа. Повторите попытку',
  );
}
export function registerPasskeyLogin(api: Router) {
  passkeySettings();
  api.post('/auth/passkeys/options', async (_req, res) => {
    const settings = passkeySettings();
    const options = await generateAuthenticationOptions({
      rpID: settings.rpID,
      userVerification: 'required',
    });
    await challenge(res, 'authentication', options.challenge);
    ok(res, options);
  });
  api.post('/auth/passkeys/verify', async (req, res) => {
    const expectedChallenge = await consume(req, res, 'authentication');
    const { response } = z
      .object({
        response: z.custom<AuthenticationResponseJSON>(
          (v) => typeof v === 'object' && v !== null,
        ),
      })
      .parse(req.body);
    try {
      const settings = passkeySettings();
      const result = await db.$transaction(async (tx) => {
        const found = await tx.passkey.findUnique({
          where: { credentialId: response.id },
        });
        if (!found) throw new ApiError(400, 'Ключ доступа не найден');
        // Serialize authenticator counter updates with assertions and concurrent revocation.
        await tx.$queryRaw`SELECT "id" FROM "Passkey" WHERE "id" = ${found.id}::uuid FOR UPDATE`;
        const passkey = await tx.passkey.findUnique({
          where: { id: found.id },
          include: { user: true },
        });
        if (!passkey) throw new ApiError(400, 'Ключ доступа отозван');
        assertUserHandle(response.response.userHandle, passkey.userId);
        const counter = Number(passkey.counter);
        if (!Number.isSafeInteger(counter))
          throw new ApiError(400, 'Некорректный счётчик ключа');
        const verified = await verifyAuthenticationResponse({
          response,
          expectedChallenge,
          expectedOrigin: settings.origin,
          expectedRPID: settings.rpID,
          requireUserVerification: true,
          credential: {
            id: passkey.credentialId,
            publicKey: new Uint8Array(passkey.publicKey),
            counter,
            transports: passkey.transports as AuthenticatorTransportFuture[],
          },
        });
        if (!verified.verified)
          throw new ApiError(400, 'Ключ доступа не подтверждён');
        await tx.passkey.update({
          where: { id: passkey.id },
          data: {
            counter: BigInt(verified.authenticationInfo.newCounter),
            lastUsedAt: new Date(),
            backedUp: verified.authenticationInfo.credentialBackedUp,
          },
        });
        return passkey.user;
      });
      ok(res, await issueSession(res, result));
    } catch (error) {
      verificationFailure(error);
    }
  });
}
export function registerPasskeyManagement(api: Router) {
  api.use('/users/me/passkeys', rateLimit({ windowMs: 60000, limit: 40 }));
  api.get('/users/me/passkeys', async (req, res) =>
    ok(
      res,
      await db.passkey.findMany({
        where: { userId: uid(req) },
        select: metadata,
        orderBy: { createdAt: 'desc' },
      }),
    ),
  );
  api.post('/users/me/passkeys/options', async (req, res) => {
    const user = await db.user.findUniqueOrThrow({
      where: { id: uid(req) },
      include: { passkeys: true },
    });
    const settings = passkeySettings();
    if (user.passkeys.length >= 20)
      throw new ApiError(400, 'Можно сохранить не более 20 ключей доступа');
    const options = await generateRegistrationOptions({
      rpName: settings.rpName,
      rpID: settings.rpID,
      userID: new Uint8Array(Buffer.from(user.id, 'utf8')),
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
      excludeCredentials: user.passkeys.map((p) => ({
        id: p.credentialId,
        transports: p.transports as AuthenticatorTransportFuture[],
      })),
    });
    await challenge(res, 'registration', options.challenge, user.id);
    ok(res, options);
  });
  api.post('/users/me/passkeys/verify', async (req, res) => {
    const expectedChallenge = await consume(req, res, 'registration', uid(req));
    const { response, name } = z
      .object({
        response: z.custom<RegistrationResponseJSON>(
          (v) => typeof v === 'object' && v !== null,
        ),
        name: nameSchema.default('Ключ доступа'),
      })
      .parse(req.body);
    try {
      const settings = passkeySettings();
      const verified = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: settings.origin,
        expectedRPID: settings.rpID,
        requireUserVerification: true,
      });
      if (!verified.verified || !verified.registrationInfo)
        throw new ApiError(400, 'Ключ доступа не подтверждён');
      const { credential, credentialDeviceType, credentialBackedUp } =
        verified.registrationInfo;
      const existing = await db.passkey.findUnique({
        where: { credentialId: credential.id },
      });
      if (existing) throw new ApiError(409, 'Ключ доступа уже зарегистрирован');
      const passkey = await db.$transaction(async (tx) => {
        const userId = uid(req);
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
        if ((await tx.passkey.count({ where: { userId } })) >= 20)
          throw new ApiError(400, 'Можно сохранить не более 20 ключей доступа');
        return await tx.passkey.create({
          data: {
            credentialId: credential.id,
            userId: uid(req),
            publicKey: Buffer.from(credential.publicKey),
            counter: BigInt(credential.counter),
            name,
            deviceType: credentialDeviceType,
            backedUp: credentialBackedUp,
            transports: credential.transports || [],
          },
          select: metadata,
        });
      });
      ok(res, passkey, 201);
    } catch (error) {
      verificationFailure(error);
    }
  });
  api.patch('/users/me/passkeys/:id', async (req, res) => {
    const name = nameSchema.parse(req.body.name);
    const result = await db.passkey.updateMany({
      where: { id: String(req.params.id), userId: uid(req) },
      data: { name },
    });
    if (!result.count) throw new ApiError(404, 'Ключ доступа не найден');
    ok(
      res,
      await db.passkey.findUnique({
        where: { id: String(req.params.id) },
        select: metadata,
      }),
    );
  });
  api.delete('/users/me/passkeys/:id', async (req, res) => {
    const result = await db.passkey.deleteMany({
      where: { id: String(req.params.id), userId: uid(req) },
    });
    if (!result.count) throw new ApiError(404, 'Ключ доступа не найден');
    ok(res, null);
  });
}
