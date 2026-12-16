import { it, expect, afterEach } from 'vitest';
import {
  passkeySettings,
  userHandle,
  assertUserHandle,
} from '../src/modules/passkeys/passkeys.config.js';
const originalOrigin = process.env.WEBAUTHN_ORIGIN,
  originalRP = process.env.WEBAUTHN_RP_ID;
afterEach(() => {
  if (originalOrigin === undefined) delete process.env.WEBAUTHN_ORIGIN;
  else process.env.WEBAUTHN_ORIGIN = originalOrigin;
  if (originalRP === undefined) delete process.env.WEBAUTHN_RP_ID;
  else process.env.WEBAUTHN_RP_ID = originalRP;
});
it('encodes user ID and rejects substituted handle', () => {
  expect(userHandle('owner')).toBe('b3duZXI');
  expect(() => assertUserHandle(userHandle('other'), 'owner')).toThrow();
  expect(() => assertUserHandle(userHandle('owner'), 'owner')).not.toThrow();
});
it('rejects insecure production origins', () => {
  process.env.WEBAUTHN_ORIGIN = 'http://example.com';
  expect(() => passkeySettings()).toThrow();
});
it('rejects RP not matching configured origin', () => {
  process.env.WEBAUTHN_ORIGIN = 'https://example.com';
  process.env.WEBAUTHN_RP_ID = 'attacker.com';
  expect(() => passkeySettings()).toThrow();
});
it('accepts explicit secure origin', () => {
  process.env.WEBAUTHN_ORIGIN = 'https://docs.example.com';
  process.env.WEBAUTHN_RP_ID = 'docs.example.com';
  expect(passkeySettings()).toMatchObject({
    rpID: 'docs.example.com',
    secure: true,
  });
});
