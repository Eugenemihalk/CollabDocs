// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { Provider } from 'react-redux';
import {
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { configureStore } from '@reduxjs/toolkit';
import { api } from '../shared/api';
import PasskeyLogin from './PasskeyLogin';
import PasskeyManager from './PasskeyManager';
vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(),
  startRegistration: vi.fn(),
  WebAuthnAbortService: { cancelCeremony: vi.fn() },
}));
const authResponse = {
  id: 'key',
  rawId: 'a2V5',
  response: { clientDataJSON: 'AA', authenticatorData: 'AA', signature: 'AA' },
  type: 'public-key' as const,
  clientExtensionResults: {},
};
const registrationResponse = {
  id: 'key',
  rawId: 'a2V5',
  response: { clientDataJSON: 'AA', attestationObject: 'AA' },
  type: 'public-key' as const,
  clientExtensionResults: {},
};
beforeEach(() => {
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('PublicKeyCredential', class {});
  Object.defineProperty(navigator, 'credentials', {
    value: { get: vi.fn(), create: vi.fn() },
    configurable: true,
  });
  const NativeRequest = globalThis.Request;
  vi.stubGlobal(
    'Request',
    class extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(
          typeof input === 'string'
            ? new URL(input, 'http://localhost')
            : input,
          init,
        );
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function wrap(ui: React.ReactNode) {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (g) => g().concat(api.middleware),
  });
  return render(<Provider store={store}>{ui}</Provider>);
}
function respond(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}
describe('passkey login', () => {
  it('exchanges browser proof for a session without email', async () => {
    const onAuth = vi.fn();
    const session = {
      user: { id: 'u', name: 'Анна', email: 'anna@example.test' },
      accessToken: 'token',
    };
    const bodies: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        bodies.push(
          await request
            .clone()
            .json()
            .catch(() => null),
        );
        return request.url.endsWith('/options')
          ? respond({ challenge: 'Y2hhbGxlbmdl', rpId: 'localhost' })
          : respond(session);
      }),
    );
    vi.mocked(startAuthentication).mockResolvedValue(authResponse);
    wrap(<PasskeyLogin onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: 'Войти с Passkey' }));
    await waitFor(() => expect(onAuth).toHaveBeenCalledWith(session));
    expect(bodies[0]).toBeNull();
    expect(bodies[1]).toEqual({ response: authResponse });
  });
  it('shows cancellation and permits another attempt', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond({ challenge: 'Y2hhbGxlbmdl' })),
    );
    vi.mocked(startAuthentication).mockRejectedValue(
      new DOMException('Denied', 'NotAllowedError'),
    );
    wrap(<PasskeyLogin onAuth={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Войти с Passkey' }));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      expect.stringContaining('Подтверждение отменено'),
    );
    expect(
      screen
        .getByRole('button', { name: 'Войти с Passkey' })
        .hasAttribute('disabled'),
    ).toBe(false);
  });
});
describe('passkey enrollment', () => {
  it('trims the device label and submits only the browser registration proof', async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const body = await request
          .clone()
          .json()
          .catch(() => null);
        calls.push({ url: request.url, body });
        if (request.method === 'GET') return respond([]);
        return respond(
          request.url.endsWith('/options')
            ? { challenge: 'Y2hhbGxlbmdl' }
            : { id: 'key', name: 'Ноутбук' },
        );
      }),
    );
    vi.mocked(startRegistration).mockResolvedValue(registrationResponse);
    wrap(<PasskeyManager />);
    fireEvent.change(screen.getByLabelText('Название Passkey'), {
      target: { value: '  Ноутбук  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить Passkey' }));
    await waitFor(() =>
      expect(calls.find((c) => c.url.endsWith('/verify'))?.body).toEqual({
        response: registrationResponse,
        name: 'Ноутбук',
      }),
    );
    expect(screen.getByLabelText('Название Passkey')).toHaveProperty(
      'value',
      '',
    );
  });
});

describe('passkey revocation', () => {
  it('requires confirmation and removes only the chosen key', async () => {
    let existing = true;
    const fetchMock = vi.fn(async (request: Request) => {
      if (request.method === 'DELETE') {
        expect(request.url).toMatch(/\/users\/me\/passkeys\/key-id$/);
        existing = false;
        return respond(null);
      }
      return respond(
        existing
          ? [
              {
                id: 'key-id',
                name: 'Мой ноутбук',
                createdAt: '2026-01-01T10:00:00Z',
                lastUsedAt: null,
                deviceType: 'singleDevice',
                backedUp: false,
              },
            ]
          : [],
      );
    });
    vi.stubGlobal('fetch', fetchMock);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    wrap(<PasskeyManager />);
    const revoke = await screen.findByRole('button', {
      name: 'Удалить Passkey «Мой ноутбук»',
    });
    fireEvent.click(revoke);
    expect(
      fetchMock.mock.calls.some(([request]) => request.method === 'DELETE'),
    ).toBe(false);
    confirm.mockReturnValue(true);
    fireEvent.click(revoke);
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Удалить Passkey «Мой ноутбук»' }),
      ).toBeNull(),
    );
  });
});
