import type { Router } from 'express';
import {
  disconnectDocument,
  ok,
  uid,
  activity,
  checkFolder,
} from '../../services.js';
import { db, ApiError, permission } from '../../core.js';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
export function registerDocuments(api: Router) {
  const documentData = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    folderId: z.uuid().nullable().optional(),
  });
  api.get('/documents', async (req, res) => {
    const userId = uid(req),
      filter = String(req.query.filter || '');
    const q = String(req.query.q || '');
    const where: Prisma.DocumentWhereInput = {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      deletedAt: filter === 'trash' ? { not: null } : null,
      AND: q
        ? [
            {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { preview: { contains: q, mode: 'insensitive' } },
              ],
            },
          ]
        : [],
    };
    if (filter === 'favorites') where.favorites = { some: { userId } };
    if (filter === 'shared') where.ownerId = { not: userId };
    if (filter === 'own') where.ownerId = userId;
    if (filter === 'recent') where.views = { some: { userId } };
    if (req.query.folderId) where.folderId = String(req.query.folderId);
    const sort = ['title', 'createdAt', 'updatedAt'].includes(
      String(req.query.sort),
    )
      ? String(req.query.sort)
      : 'updatedAt';
    const docs = await db.document.findMany({
      where,
      select: {
        id: true,
        title: true,
        ownerId: true,
        folderId: true,
        preview: true,
        generation: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
        members: true,
        favorites: { where: { userId } },
        views: { where: { userId } },
      },
      orderBy: { [sort]: sort === 'title' ? 'asc' : 'desc' },
      take: 100,
      skip: Math.max(0, Number(req.query.offset) || 0),
    });
    if (String(req.query.sort) === 'lastOpenedAt' || filter === 'recent')
      docs.sort(
        (a, b) =>
          (b.views[0]?.openedAt.getTime() || 0) -
          (a.views[0]?.openedAt.getTime() || 0),
      );
    ok(
      res,
      docs.map((d) => ({
        ...d,
        lastOpenedAt: d.views[0]?.openedAt,
        role:
          d.ownerId === userId
            ? 'OWNER'
            : d.members.find((m) => m.userId === userId)?.role,
        favorite: d.favorites.length > 0,
      })),
    );
  });
  api.post('/documents', async (req, res) => {
    const data = documentData.parse(req.body);
    await checkFolder(data.folderId, uid(req));
    const doc = await db.document.create({
      data: { ...data, ownerId: uid(req) },
    });
    await activity(doc.id, uid(req), 'Создание документа');
    ok(res, { ...doc, state: undefined, role: 'OWNER', favorite: false }, 201);
  });
  api.get('/documents/:id', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req));
    await db.documentView.upsert({
      where: { documentId_userId: { documentId: doc.id, userId: uid(req) } },
      create: { documentId: doc.id, userId: uid(req) },
      update: { openedAt: new Date() },
    });
    ok(res, {
      ...doc,
      state: undefined,
      favorite: !!(await db.documentFavorite.findUnique({
        where: { documentId_userId: { documentId: doc.id, userId: uid(req) } },
      })),
    });
  });
  api.patch('/documents/:id', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'edit');
    const data = documentData.parse(req.body);
    await checkFolder(data.folderId, uid(req));
    if (data.folderId !== undefined && doc.ownerId !== uid(req))
      throw new ApiError(403, 'Только владелец перемещает документ');
    const updated = await db.document.update({ where: { id: doc.id }, data });
    await activity(doc.id, uid(req), 'Изменение документа');
    ok(res, { ...updated, state: undefined, role: doc.role });
  });
  api.delete('/documents/:id', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'manage');
    await db.document.update({
      where: { id: doc.id },
      data: { deletedAt: new Date() },
    });
    disconnectDocument(doc.id);
    await activity(doc.id, uid(req), 'Удаление в корзину');
    ok(res, null);
  });
  api.post('/documents/:id/restore', async (req, res) => {
    const doc = await permission(
      String(req.params.id),
      uid(req),
      'manage',
      true,
    );
    const restored = await db.document.update({
      where: { id: doc.id },
      data: { deletedAt: null },
    });
    ok(res, { ...restored, state: undefined });
  });
  api.delete('/documents/:id/permanent', async (req, res) => {
    const doc = await permission(
      String(req.params.id),
      uid(req),
      'manage',
      true,
    );
    if (!doc.deletedAt)
      throw new ApiError(400, 'Сначала переместите документ в корзину');
    await db.document.delete({ where: { id: doc.id } });
    ok(res, null);
  });
  api.post('/documents/:id/duplicate', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req));
    const copy = await db.document.create({
      data: {
        title: `${doc.title} — копия`,
        ownerId: uid(req),
        state: doc.state,
        preview: doc.preview,
      },
    });
    ok(res, { ...copy, state: undefined }, 201);
  });
  api.post('/documents/:id/favorite', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req));
    const key = { documentId: doc.id, userId: uid(req) };
    const existing = await db.documentFavorite.findUnique({
      where: { documentId_userId: key },
    });
    if (existing)
      await db.documentFavorite.delete({ where: { documentId_userId: key } });
    else await db.documentFavorite.create({ data: key });
    ok(res, { favorite: !existing });
  });
}
