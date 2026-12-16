// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from './store';
import { Auth, errorText } from './App';
afterEach(cleanup);
function renderAuth(register = false) {
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <Auth register={register} onAuth={() => {}} />
      </MemoryRouter>
    </Provider>,
  );
}
describe('authentication forms', () => {
  it('provides labelled email and protected password inputs', () => {
    renderAuth();
    expect(
      screen.getByLabelText('Электронная почта').getAttribute('type'),
    ).toBe('email');
    expect(screen.getByLabelText('Пароль').getAttribute('type')).toBe(
      'password',
    );
  });
  it('lets the user inspect their password', () => {
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
    expect(screen.getByLabelText('Пароль').getAttribute('type')).toBe('text');
  });
  it('offers useful hints and an inline password toggle without losing input', () => {
    renderAuth();
    const password = screen.getByLabelText('Пароль');
    expect(password.getAttribute('placeholder')).toBeTruthy();
    fireEvent.change(password, { target: { value: 'ExamplePassword123!' } });
    const toggle = screen.getByRole('button', { name: 'Показать пароль' });
    expect(toggle.closest('.password-field')?.contains(password)).toBe(true);
    expect(toggle.getAttribute('type')).toBe('button');
    fireEvent.click(toggle);
    expect(password.getAttribute('type')).toBe('text');
    expect((password as HTMLInputElement).value).toBe('ExamplePassword123!');
    fireEvent.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
    expect(password.getAttribute('type')).toBe('password');
  });
  it('requires a name and confirmation when registering', () => {
    renderAuth(true);
    expect(screen.getByLabelText('Ваше имя').hasAttribute('required')).toBe(
      true,
    );
    expect(
      screen.getByLabelText('Повторите пароль').hasAttribute('required'),
    ).toBe(true);
  });
});
describe('API errors', () => {
  it('preserves useful server validation errors', () =>
    expect(
      errorText({ data: { error: { message: 'Недостаточно прав' } } }),
    ).toBe('Недостаточно прав'));
  it('gives a recovery hint on a network failure', () =>
    expect(errorText({ status: 'FETCH_ERROR' })).toContain('соединение'));
});
