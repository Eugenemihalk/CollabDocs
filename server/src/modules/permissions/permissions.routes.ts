import type { Router } from 'express';
import {
  disconnectDocument,
  ok,
  uid,
  mail,
  activity,
  notify,
} from '../../services.js';
import {
  db,
  hash,
  randomToken,
  publicUser,
  ApiError,
  permission,
} from '../../core.js';
import { z } from 'zod';
export function registerPermissions(api: Router) {
  const roleSchema = z.enum(['EDITOR', 'COMMENTER', 'VIEWER']);
  api.get('/documents/:id/members', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req));
    const members = await db.documentMember.findMany({
      where: { documentId: doc.id },
      include: { user: true },
    });
    const owner = await db.user.findUniqueOrThrow({
      where: { id: doc.ownerId },
    });
    ok(res, [
      { ...publicUser(owner), userId: owner.id, role: 'OWNER' },
      ...members.map((m) => ({
        ...publicUser(m.user),
        userId: m.userId,
        role: m.role,
      })),
    ]);
  });
  api.post('/documents/:id/members', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'manage');
    const { email, role } = z
      .object({ email: z.email(), role: roleSchema })
      .parse(req.body);
    const user = await db.user.findUnique({ where: { email } });
    if (!user)
      throw new ApiError(
        404,
        'Пользователь не зарегистрирован. Создайте приглашение',
      );
    if (user.id === doc.ownerId) throw new ApiError(400, 'Это владелец');
    ok(
      res,
      await db.documentMember.upsert({
        where: { documentId_userId: { documentId: doc.id, userId: user.id } },
        create: { documentId: doc.id, userId: user.id, role },
        update: { role },
      }),
    );
    disconnectDocument(doc.id);
    await notify(user.id, doc.id, `Вам предоставлен доступ: ${doc.title}`);
    await activity(doc.id, uid(req), 'Предоставление доступа');
  });
  api.patch('/documents/:id/members/:userId', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'manage');
    const role = roleSchema.parse(req.body.role);
    const userId = String(req.params.userId);
    ok(
      res,
      await db.documentMember.update({
        where: { documentId_userId: { documentId: doc.id, userId } },
        data: { role },
      }),
    );
    disconnectDocument(doc.id);
    await notify(userId, doc.id, 'Изменены права доступа');
  });
  api.delete('/documents/:id/members/:userId', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req));
    const userId = String(req.params.userId);
    if (doc.role !== 'OWNER' && userId !== uid(req))
      throw new ApiError(403, 'Недостаточно прав');
    await db.documentMember.deleteMany({
      where: { documentId: doc.id, userId },
    });
    disconnectDocument(doc.id);
    await notify(userId, doc.id, 'Доступ отозван');
    ok(res, null);
  });
  api.get('/documents/:id/invitations', async (req, res) => {
    await permission(String(req.params.id), uid(req), 'manage');
    ok(
      res,
      await db.documentInvitation.findMany({
        where: { documentId: String(req.params.id) },
        select: { id: true, email: true, role: true, expiresAt: true },
      }),
    );
  });
  api.post('/documents/:id/invitations', async (req, res) => {
    const doc = await permission(String(req.params.id), uid(req), 'manage');
    const data = z
      .object({
        email: z.email().optional(),
        role: roleSchema,
        expiresInDays: z.number().min(1).max(30).default(7),
      })
      .parse(req.body);
    const token = randomToken();
    const invitation = await db.documentInvitation.create({
      data: {
        documentId: doc.id,
        email: data.email,
        role: data.role,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + data.expiresInDays * 86400000),
      },
    });
    const url = `${process.env.CLIENT_URL || 'http://localhost:5173'}/invite/${token}`;
    if (data.email) await mail(data.email, 'Приглашение в CollabDocs', url);
    ok(res, { id: invitation.id, token, url });
  });
  api.delete('/documents/:id/invitations/:invitationId', async (req, res) => {
    await permission(String(req.params.id), uid(req), 'manage');
    await db.documentInvitation.deleteMany({
      where: {
        id: String(req.params.invitationId),
        documentId: String(req.params.id),
      },
    });
    ok(res, null);
  });
  api.post('/invitations/:token/accept', async (req, res) => {
    const invite = await db.documentInvitation.findUnique({
      where: { tokenHash: hash(String(req.params.token)) },
      include: { document: true },
    });
    const user = await db.user.findUniqueOrThrow({ where: { id: uid(req) } });
    if (
      !invite ||
      invite.expiresAt < new Date() ||
      invite.document.deletedAt ||
      (invite.email && invite.email !== user.email)
    )
      throw new ApiError(400, 'Приглашение недействительно');
    if (invite.document.ownerId !== user.id)
      await db.documentMember.upsert({
        where: {
          documentId_userId: { documentId: invite.documentId, userId: user.id },
        },
        create: {
          documentId: invite.documentId,
          userId: user.id,
          role: invite.role,
        },
        update: {},
      });
    ok(res, { documentId: invite.documentId });
  });
}
