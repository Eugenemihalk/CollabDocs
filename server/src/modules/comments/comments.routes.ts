import type { Router } from 'express';
import { ok, uid, activity, notify, emitDocument } from '../../services.js';
import { db, ApiError, permission } from '../../core.js';
import { z } from 'zod';
export function registerComments(api: Router) {
  api.get('/documents/:id/comments', async (req, res) => {
    await permission(String(req.params.id), uid(req));
    ok(
      res,
      await db.comment.findMany({
        where: { documentId: String(req.params.id) },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    );
  });
  api.post('/documents/:id/comments', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'comment');
    const data = z
      .object({
        content: z.string().trim().min(1).max(10000),
        anchor: z.string().max(20000).nullable().optional(),
        parentId: z.uuid().nullable().optional(),
      })
      .parse(req.body);
    if (
      data.parentId &&
      !(await db.comment.findFirst({
        where: { id: data.parentId, documentId: doc.id },
      }))
    )
      throw new ApiError(400, 'Обсуждение не найдено');
    const comment = await db.comment.create({
      data: { ...data, documentId: doc.id, userId: uid(req) },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });
    for (const userId of new Set([
      doc.ownerId,
      ...doc.members.map((m) => m.userId),
    ]))
      if (userId !== uid(req))
        await notify(
          userId,
          doc.id,
          `Новый комментарий: ${data.content.slice(0, 100)}`,
        );
    await activity(doc.id, uid(req), 'Добавлен комментарий');
    await emitDocument(doc.id, 'comments:changed');
    ok(res, comment, 201);
  });
  api.patch('/documents/:id/comments/:commentId', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'comment');
    const c = await db.comment.findFirst({
      where: { id: String(req.params.commentId), documentId: doc.id },
    });
    if (!c) throw new ApiError(404, 'Комментарий не найден');
    const data = z
      .object({
        content: z.string().min(1).max(10000).optional(),
        resolved: z.boolean().optional(),
      })
      .parse(req.body);
    if (data.content && c.userId !== uid(req))
      throw new ApiError(403, 'Это чужой комментарий');
    ok(res, await db.comment.update({ where: { id: c.id }, data }));
    await emitDocument(doc.id, 'comments:changed');
  });
  api.delete('/documents/:id/comments/:commentId', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'comment');
    const c = await db.comment.findFirst({
      where: { id: String(req.params.commentId), documentId: doc.id },
    });
    if (!c || c.userId !== uid(req))
      throw new ApiError(403, 'Это чужой комментарий');
    await db.comment.delete({ where: { id: c.id } });
    ok(res, null);
  });
}
