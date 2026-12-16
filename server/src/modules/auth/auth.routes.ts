import type { Router, Response } from 'express';
import { ok, mail } from '../../services.js';
import {
  db,
  hash,
  randomToken,
  credentials,
  publicUser,
  ApiError,
  accessToken,
  passwordHash,
  passwordVerify,
} from '../../core.js';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/api/v1/auth',
  maxAge: 30 * 86400000,
};
export async function issueSession(
  res: Response,
  user: Parameters<typeof publicUser>[0],
) {
  const token = randomToken();
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + 30 * 86400000),
    },
  });
  res.cookie('refreshToken', token, cookieOptions);
  return { user: publicUser(user), accessToken: accessToken(user.id) };
}

export function registerAuth(api: Router) {
  api.use('/auth', rateLimit({ windowMs: 60000, limit: 40 }));
  api.post('/auth/register', async (req, res) => {
    const data = credentials
      .extend({ name: z.string().trim().min(2).max(80) })
      .parse(req.body);
    const user = await db.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash: await passwordHash(data.password),
      },
    });
    ok(res, await issueSession(res, user), 201);
  });
  api.post('/auth/login', async (req, res) => {
    const data = credentials.parse(req.body);
    const user = await db.user.findUnique({ where: { email: data.email } });
    if (!user || !(await passwordVerify(user.passwordHash, data.password)))
      throw new ApiError(401, 'Неверный email или пароль');
    ok(res, await issueSession(res, user));
  });
  api.post('/auth/refresh', async (req, res) => {
    const old = await db.session.findUnique({
      where: { tokenHash: hash(String(req.cookies.refreshToken || '')) },
      include: { user: true },
    });
    if (!old || old.expiresAt < new Date())
      throw new ApiError(401, 'Сессия истекла');
    const consumed = await db.session.deleteMany({ where: { id: old.id } });
    if (consumed.count !== 1) throw new ApiError(401, 'Сессия истекла');
    ok(res, await issueSession(res, old.user));
  });
  api.post('/auth/logout', async (req, res) => {
    await db.session.deleteMany({
      where: { tokenHash: hash(String(req.cookies.refreshToken || '')) },
    });
    res.clearCookie('refreshToken', cookieOptions);
    ok(res, null);
  });
  api.post('/auth/forgot-password', async (req, res) => {
    const email = z.email().parse(req.body.email);
    const user = await db.user.findUnique({ where: { email } });
    if (user) {
      const token = randomToken();
      await db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      await mail(
        email,
        'Восстановление пароля',
        `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}`,
      );
    }
    ok(res, { message: 'Если аккаунт существует, письмо отправлено' });
  });
  api.post('/auth/reset-password', async (req, res) => {
    const { token, password } = z
      .object({ token: z.string(), password: z.string().min(8).max(128) })
      .parse(req.body);
    const reset = await db.passwordResetToken.findUnique({
      where: { tokenHash: hash(token) },
    });
    if (!reset || reset.expiresAt < new Date())
      throw new ApiError(400, 'Ссылка недействительна');
    const newHash = await passwordHash(password);
    await db.$transaction(async (tx) => {
      const consumed = await tx.passwordResetToken.deleteMany({
        where: { id: reset.id },
      });
      if (consumed.count !== 1)
        throw new ApiError(400, 'Ссылка недействительна');
      await tx.user.update({
        where: { id: reset.userId },
        data: { passwordHash: newHash },
      });
      await tx.passwordResetToken.deleteMany({
        where: { userId: reset.userId },
      });
      await tx.session.deleteMany({ where: { userId: reset.userId } });
    });
    ok(res, null);
  });
}
