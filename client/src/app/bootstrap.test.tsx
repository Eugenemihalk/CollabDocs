// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from './store';
import App from './App';
import { api } from '../shared/api';
afterEach(() => {
  cleanup();
  store.dispatch(api.util.resetApiState());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function mount(path: string) {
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
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </Provider>,
  );
}
describe('session bootstrap', () => {
  it('shows public landing while the API is still pending', () => {
    mount('/');
    expect(
      screen.getByRole('heading', { name: 'Хорошие идеи становятся общими.' }),
    ).toBeTruthy();
  });
  it('holds private routes until authentication is checked', () => {
    mount('/app');
    expect(screen.getByText('Загружаем пространство…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Новый документ' })).toBeNull();
  });
});
