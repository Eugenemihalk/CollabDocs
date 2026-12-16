import './config/env.js';
import { PrismaClient, Role } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import argon2 from 'argon2';
import { z } from 'zod';
export const db = new PrismaClient();
export const secret = process.env.JWT_SECRET || '';
export const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export const randomToken = () => randomBytes(32).toString('hex');
export const credentials = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
});
export const publicUser = (u: {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  theme: string;
}) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  avatarUrl: u.avatarUrl,
  theme: u.theme,
});
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function verifyToken(token: string): string {
  const payload = jwt.verify(token, secret);
  if (typeof payload === 'string' || !payload.sub)
    throw new ApiError(401, 'Требуется вход');
  return payload.sub;
}
export const accessToken = (userId: string) =>
  jwt.sign({}, secret, { subject: userId, expiresIn: '15m' });
export const passwordHash = (p: string) =>
  argon2.hash(p, { type: argon2.argon2id });
export const passwordVerify = (h: string, p: string) => argon2.verify(h, p);
export function allows(
  role: Role,
  action: 'read' | 'edit' | 'comment' | 'manage' | 'history',
) {
  return (
    role === 'OWNER' ||
    (role === 'EDITOR' && action !== 'manage') ||
    (role === 'COMMENTER' && ['read', 'comment'].includes(action)) ||
    (role === 'VIEWER' && action === 'read')
  );
}
export async function permission(
  id: string,
  userId: string,
  action: 'read' | 'edit' | 'comment' | 'manage' | 'history' = 'read',
  trash = false,
) {
  const doc = await db.document.findUnique({
    where: { id },
    include: { members: true },
  });
  if (!doc || (!trash && doc.deletedAt))
    throw new ApiError(404, 'Документ не найден');
  const role =
    doc.ownerId === userId
      ? 'OWNER'
      : doc.members.find((m) => m.userId === userId)?.role;
  if (!role || !allows(role, action))
    throw new ApiError(403, 'Недостаточно прав');
  return { ...doc, role };
}
