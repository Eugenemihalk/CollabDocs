import type { Router } from 'express';
import { ok, uid } from '../../services.js';
import { db, permission } from '../../core.js';
export function registerNotifications(api: Router) {
  api.get('/documents/:id/activity', async (req, res) => {
    await permission(String(req.params.id), uid(req));
    ok(
      res,
      await db.activityLog.findMany({
        where: { documentId: String(req.params.id) },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  });
  api.get('/notifications', async (req, res) =>
    ok(
      res,
      await db.notification.findMany({
        where: { userId: uid(req) },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ),
  );
  api.patch('/notifications/:id/read', async (req, res) => {
    await db.notification.updateMany({
      where: { id: String(req.params.id), userId: uid(req) },
      data: { read: true },
    });
    ok(res, null);
  });
  api.post('/notifications/read-all', async (req, res) => {
    await db.notification.updateMany({
      where: { userId: uid(req) },
      data: { read: true },
    });
    ok(res, null);
  });
}
