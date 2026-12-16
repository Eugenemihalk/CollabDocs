import type { Request, Response } from 'express';
import type { Server as SocketServer } from 'socket.io';
import nodemailer from 'nodemailer';
import { db, ApiError } from './core.js';
export let io: SocketServer | undefined;
export function setSocket(server: SocketServer) {
  io = server;
}
export let disconnectDocument: (id: string) => void = () => {};
export let flushDocument: (id: string) => Promise<void> = async () => {};
export function setFlushDocument(fn: (id: string) => Promise<void>) {
  flushDocument = fn;
}
export function setDisconnect(fn: (id: string) => void) {
  disconnectDocument = fn;
}
export const ok = (res: Response, data: unknown, status = 200) =>
  res.status(status).json({ success: true, data });
export const uid = (req: Request) => resUser(req);
export function resUser(req: Request) {
  return (req as Request & { userId: string }).userId;
}
export const mail = (to: string, subject: string, text: string) =>
  nodemailer
    .createTransport({
      host: process.env.SMTP_HOST || 'localhost',
      port: Number(process.env.SMTP_PORT || 1025),
      secure: false,
    })
    .sendMail({
      from: 'CollabDocs <noreply@collabdocs.local>',
      to,
      subject,
      text,
    });
export async function activity(
  documentId: string,
  userId: string,
  action: string,
) {
  await db.activityLog.create({ data: { documentId, userId, action } });
}
export async function notify(
  userId: string,
  documentId: string,
  message: string,
) {
  const n = await db.notification.create({
    data: { userId, documentId, message },
  });
  io?.to(userId).emit('notification', n);
}
export async function emitDocument(documentId: string, event: string) {
  const doc = await db.document.findUnique({
    where: { id: documentId },
    include: { members: true },
  });
  if (doc)
    for (const userId of new Set([
      doc.ownerId,
      ...doc.members.map((m) => m.userId),
    ]))
      io?.to(userId).emit(event, { documentId });
}
export async function checkFolder(
  folderId: string | null | undefined,
  userId: string,
) {
  if (
    folderId &&
    !(await db.folder.findFirst({
      where: { id: folderId, ownerId: userId, deletedAt: null },
    }))
  )
    throw new ApiError(403, 'Папка недоступна');
}
