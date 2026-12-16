import type { Router } from 'express';
import { ok, uid } from '../../services.js';
import {
  db,
  publicUser,
  ApiError,
  passwordHash,
  passwordVerify,
} from '../../core.js';
import { z } from 'zod';
export function registerUsers(api: Router) {
  api.get('/users/me', async (req, res) =>
    ok(
      res,
      publicUser(await db.user.findUniqueOrThrow({ where: { id: uid(req) } })),
    ),
  );
  api.patch('/users/me', async (req, res) => {
    const data = z
      .object({
        name: z.string().min(2).max(80).optional(),
        theme: z.enum(['light', 'dark', 'system']).optional(),
        avatarUrl: z
          .string()
          .regex(/^\/api\/v1\/files\/[0-9a-f-]{36}$/)
          .nullable()
          .optional(),
      })
      .parse(req.body);
    if (data.avatarUrl) {
      const file = await db.fileAsset.findFirst({
        where: { id: data.avatarUrl.split('/').pop(), ownerId: uid(req) },
      });
      if (!file) throw new ApiError(403, 'Файл недоступен');
    }
    ok(
      res,
      publicUser(await db.user.update({ where: { id: uid(req) }, data })),
    );
  });
  api.post('/auth/logout-all', async (req, res) => {
    await db.session.deleteMany({ where: { userId: uid(req) } });
    ok(res, null);
  });
  api.post('/users/me/password', async (req, res) => {
    const { currentPassword, password } = z
      .object({
        currentPassword: z.string(),
        password: z.string().min(8).max(128),
      })
      .parse(req.body);
    const user = await db.user.findUniqueOrThrow({ where: { id: uid(req) } });
    if (!(await passwordVerify(user.passwordHash, currentPassword)))
      throw new ApiError(400, 'Неверный пароль');
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: await passwordHash(password) },
    });
    await db.session.deleteMany({ where: { userId: user.id } });
    ok(res, null);
  });
}
