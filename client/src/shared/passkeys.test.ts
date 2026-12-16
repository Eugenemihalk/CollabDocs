// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { passkeyErrorText, passkeyUnavailableReason } from './passkeys';
afterEach(() => {
  vi.unstubAllGlobals();
});
describe('passkey guidance', () => {
  it('explains why insecure origins cannot use a passkey', () => {
    vi.stubGlobal('isSecureContext', false);
    expect(passkeyUnavailableReason()).toContain('HTTPS');
  });
  it('uses a friendly cancellation message', () => {
    expect(
      passkeyErrorText(new DOMException('User denied', 'NotAllowedError')),
    ).toContain('Подтверждение отменено');
  });
  it('preserves useful API errors', () => {
    expect(
      passkeyErrorText({ data: { error: { message: 'Ключ отозван' } } }),
    ).toBe('Ключ отозван');
  });
  it('explains duplicate credentials', () => {
    expect(
      passkeyErrorText(new DOMException('Duplicate', 'InvalidStateError')),
    ).toContain('уже добавлен');
  });
});
