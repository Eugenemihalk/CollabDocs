import { describe, it, expect, vi, afterEach } from 'vitest';
import { getRealtimeToken, refreshSession, setToken } from './api';
afterEach(() => {
  vi.unstubAllGlobals();
  setToken('');
});
describe('session recovery', () => {
  it('shares a refresh request between concurrent callers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { accessToken: 'new-token' } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(await Promise.all([refreshSession(), refreshSession()])).toEqual([
      true,
      true,
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('keeps a valid in-memory token for realtime reconnect', async () => {
    const token = `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
    setToken(token);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await getRealtimeToken()).toBe(token);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('recovers an expired realtime token', async () => {
    setToken('invalid');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: { accessToken: 'replacement' } }),
      }),
    );
    expect(await getRealtimeToken()).toBe('replacement');
  });
  it('reports failed network recovery without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await refreshSession()).toBe(false);
  });
});
