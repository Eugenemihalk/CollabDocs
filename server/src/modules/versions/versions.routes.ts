import type { Router } from 'express';
import {
  disconnectDocument,
  flushDocument,
  ok,
  uid,
  activity,
} from '../../services.js';
import { db, ApiError, permission } from '../../core.js';
import { z } from 'zod';
export function registerVersions(api: Router) {
  api.get('/documents/:id/versions', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'history');
    ok(
      res,
      await db.documentVersion.findMany({
        where: { documentId: doc.id },
        select: {
          id: true,
          name: true,
          authorId: true,
          createdAt: true,
          preview: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
  });
  api.post('/documents/:id/versions', async (req, res) => {
    await permission(String(req.params.id), uid(req), 'history');
    await flushDocument(String(req.params.id));
    const doc = await permission(String(req.params.id), uid(req), 'history');
    const name = z.string().min(1).max(100).parse(req.body.name);
    ok(
      res,
      await db.documentVersion.create({
        data: {
          documentId: doc.id,
          name,
          authorId: uid(req),
          state: doc.state || Buffer.from([0, 0]),
          preview: doc.preview,
        },
      }),
      201,
    );
  });
  api.get('/documents/:id/versions/:versionId', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'history');
    const v = await db.documentVersion.findFirst({
      where: { id: String(req.params.versionId), documentId: doc.id },
    });
    if (!v) throw new ApiError(404, 'Версия не найдена');
    ok(res, { ...v, state: Buffer.from(v.state).toString('base64') });
  });
  api.post('/documents/:id/versions/:versionId/restore', async (req, res) => {
    await permission(String(req.params.id), uid(req), 'manage');
    await flushDocument(String(req.params.id));
    const doc = await permission(String(req.params.id), uid(req), 'manage');
    const v = await db.documentVersion.findFirst({
      where: { id: String(req.params.versionId), documentId: doc.id },
    });
    if (!v) throw new ApiError(404, 'Версия не найдена');
    await db.$transaction([
      db.documentVersion.create({
        data: {
          documentId: doc.id,
          name: 'Перед восстановлением',
          authorId: uid(req),
          state: doc.state || Buffer.from([0, 0]),
          preview: doc.preview,
        },
      }),
      db.document.update({
        where: { id: doc.id },
        data: {
          state: v.state,
          preview: v.preview,
          generation: { increment: 1 },
        },
      }),
    ]);
    disconnectDocument(doc.id);
    await activity(doc.id, uid(req), 'Восстановление версии');
    ok(res, { generation: doc.generation + 1 });
  });
}
