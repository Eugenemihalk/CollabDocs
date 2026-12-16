// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Landing from './Landing';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
function mount() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  return render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  );
}
describe('landing theme', () => {
  it('switches and persists the shared theme', () => {
    const { unmount } = mount();
    fireEvent.click(
      screen.getByRole('button', { name: 'Включить тёмную тему' }),
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    unmount();
    mount();
    expect(
      screen.getByRole('button', { name: 'Включить светлую тему' }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Включить светлую тему' }),
    );
    expect(document.documentElement.dataset.theme).toBe('light');
  });
  it('places the decorative wave outside the constrained hero content', () => {
    const { container } = mount();
    const scene = container.querySelector('.hero-scene');
    expect(scene?.querySelector(':scope > .hero-wave')).toBeTruthy();
    expect(container.querySelector('.hero .hero-wave')).toBeNull();
  });
});
