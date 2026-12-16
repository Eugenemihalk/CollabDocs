import type { Router } from 'express';
import { ok, uid, checkFolder } from '../../services.js';
import { db, ApiError } from '../../core.js';
import { z } from 'zod';
export function registerFolders(api: Router) {
  api.get('/folders', async (req, res) =>
    ok(
      res,
      await db.folder.findMany({
        where: { ownerId: uid(req) },
        orderBy: { name: 'asc' },
      }),
    ),
  );
  api.post('/folders', async (req, res) => {
    const data = z
      .object({
        name: z.string().min(1).max(100),
        parentId: z.uuid().nullable().optional(),
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
      })
      .parse(req.body);
    await checkFolder(data.parentId, uid(req));
    ok(
      res,
      await db.folder.create({ data: { ...data, ownerId: uid(req) } }),
      201,
    );
  });
  api.patch('/folders/:id', async (req, res) => {
    const id = String(req.params.id);
    const folder = await db.folder.findFirst({
      where: { id, ownerId: uid(req) },
    });
    if (!folder) throw new ApiError(404, 'Папка не найдена');
    const data = z
      .object({
        name: z.string().min(1).max(100).optional(),
        parentId: z.uuid().nullable().optional(),
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
        deletedAt: z.null().optional(),
      })
      .parse(req.body);
    await checkFolder(data.parentId, uid(req));
    let parent = data.parentId;
    while (parent) {
      if (parent === id) throw new ApiError(400, 'Циклическая вложенность');
      parent = (await db.folder.findUnique({ where: { id: parent } }))
        ?.parentId;
    }
    ok(res, await db.folder.update({ where: { id }, data }));
  });
  api.delete('/folders/:id', async (req, res) => {
    const id = String(req.params.id);
    if (!(await db.folder.findFirst({ where: { id, ownerId: uid(req) } })))
      throw new ApiError(404, 'Папка не найдена');
    await db.$transaction([
      db.document.updateMany({
        where: { folderId: id, ownerId: uid(req) },
        data: { folderId: null },
      }),
      db.folder.updateMany({
        where: { parentId: id, ownerId: uid(req) },
        data: { parentId: null },
      }),
      db.folder.update({ where: { id }, data: { deletedAt: new Date() } }),
    ]);
    ok(res, null);
  });
}
