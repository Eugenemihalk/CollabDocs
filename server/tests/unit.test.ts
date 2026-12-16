import jwt from 'jsonwebtoken';
import { describe, it, expect } from 'vitest';
import {
  allows,
  credentials,
  passwordHash,
  passwordVerify,
  verifyToken,
  secret,
} from '../src/core.js';
describe('security', () => {
  it('restricts viewer and commenter', () => {
    expect(allows('VIEWER', 'edit')).toBe(false);
    expect(allows('COMMENTER', 'comment')).toBe(true);
    expect(allows('EDITOR', 'manage')).toBe(false);
    expect(allows('OWNER', 'manage')).toBe(true);
  });
  it('validates credentials', () => {
    expect(
      credentials.safeParse({ email: 'invalid', password: 'short' }).success,
    ).toBe(false);
  });
  it('hashes passwords with argon2id', async () => {
    const h = await passwordHash('Secure123!');
    expect(h).toContain('argon2id');
    expect(await passwordVerify(h, 'Secure123!')).toBe(true);
    expect(await passwordVerify(h, 'wrong')).toBe(false);
  });
});

it('rejects expired JWT', () => {
  const token = jwt.sign({}, secret, { subject: 'user', expiresIn: -1 });
  expect(() => verifyToken(token)).toThrow();
});
it('rejects forged JWT', () => {
  const token = jwt.sign({}, 'another-secret', { subject: 'user' });
  expect(() => verifyToken(token)).toThrow();
});
