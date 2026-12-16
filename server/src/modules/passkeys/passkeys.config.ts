import { ApiError } from '../../core.js';
export function passkeySettings() {
  const value =
    process.env.WEBAUTHN_ORIGIN ||
    process.env.CLIENT_URL ||
    'http://localhost:5173';
  const origin = new URL(value);
  const rpID = process.env.WEBAUTHN_RP_ID || origin.hostname;
  if (
    origin.origin !== value ||
    origin.username ||
    origin.password ||
    (!['localhost', '127.0.0.1'].includes(origin.hostname) &&
      origin.protocol !== 'https:') ||
    origin.hostname !== rpID
  )
    throw new Error(
      'WEBAUTHN_ORIGIN must be an exact HTTPS origin (HTTP localhost allowed), WEBAUTHN_RP_ID must match its hostname',
    );
  return {
    origin: origin.origin,
    rpID,
    rpName: 'CollabDocs',
    secure: origin.protocol === 'https:',
  };
}
export function userHandle(userId: string) {
  return Buffer.from(userId, 'utf8').toString('base64url');
}
export function assertUserHandle(
  value: string | null | undefined,
  userId: string,
) {
  if (!value || value !== userHandle(userId))
    throw new ApiError(400, 'Ключ доступа не принадлежит пользователю');
}
