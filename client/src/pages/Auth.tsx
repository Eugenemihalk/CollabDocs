import PasskeyLogin from '../widgets/PasskeyLogin';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PasswordInput } from '../shared/PasswordInput';
import { useNavigate, Link } from 'react-router-dom';
import { Files } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from '../widgets/Logo';
import { errorText } from '../shared/errors';
import { useMutateMutation, setToken, type User } from '../shared/api';
export default function Auth({
  register = false,
  recovery = false,
  reset = false,
  onAuth,
}: {
  register?: boolean;
  recovery?: boolean;
  reset?: boolean;
  onAuth: (u: User) => void;
}) {
  const navigate = useNavigate();
  const [mutate, { isLoading }] = useMutateMutation();
  const {
    register: field,
    handleSubmit,
    formState: { errors },
  } = useForm<{
    name: string;
    email: string;
    password: string;
    confirm: string;
  }>();
  return (
    <div className="auth">
      <aside>
        <Logo />
        <h1>
          Ваши мысли.
          <br />
          Общие возможности.
        </h1>
        <p>Документы, обсуждения и команда — в одном пространстве.</p>
        <Files size={130} strokeWidth={0.7} />
      </aside>
      <main>
        <form
          onSubmit={handleSubmit(async (values) => {
            const parsed = z
              .object({
                name: register
                  ? z
                      .string()
                      .trim()
                      .min(2, 'Имя должно содержать минимум 2 символа')
                  : z.string().optional(),
                email: reset
                  ? z.string().optional()
                  : z.email('Введите корректную электронную почту'),
                password: recovery
                  ? z.string().optional()
                  : z
                      .string()
                      .min(8, 'Пароль должен содержать минимум 8 символов')
                      .max(128, 'Пароль слишком длинный'),
                confirm: z.string().optional(),
              })
              .safeParse(values);
            if (!parsed.success) {
              toast.error(parsed.error.issues[0]?.message || 'Проверьте поля');
              return;
            }
            const f = { get: (key: keyof typeof values) => values[key] };
            if ((register || reset) && f.get('password') !== f.get('confirm'))
              return toast.error('Пароли не совпадают');
            try {
              const r = await mutate({
                url: register
                  ? '/auth/register'
                  : recovery
                    ? '/auth/forgot-password'
                    : reset
                      ? '/auth/reset-password'
                      : '/auth/login',
                body: {
                  email: f.get('email'),
                  name: f.get('name'),
                  password: f.get('password'),
                  token: new URLSearchParams(location.search).get('token'),
                },
              }).unwrap();
              if (recovery || reset) {
                toast.success(
                  recovery
                    ? 'Если адрес зарегистрирован, письмо отправлено'
                    : 'Пароль изменён',
                );
                navigate('/login');
              } else {
                const a = r as { accessToken: string; user: User };
                setToken(a.accessToken);
                onAuth(a.user);
                const next = new URLSearchParams(location.search).get('next');
                navigate(
                  next && /^\/(invite|documents)\//.test(next) ? next : '/app',
                );
              }
            } catch (err) {
              toast.error(errorText(err));
            }
          })}
        >
          <Logo />
          <h1>
            {register
              ? 'Создайте аккаунт'
              : recovery
                ? 'Восстановление пароля'
                : reset
                  ? 'Новый пароль'
                  : 'С возвращением'}
          </h1>
          <p className="subtle">
            {register
              ? 'Начните создавать вместе с CollabDocs'
              : 'Продолжите работу над вашими документами'}
          </p>
          {!register && !recovery && !reset && (
            <PasskeyLogin
              disabled={isLoading}
              onAuth={(auth) => {
                setToken(auth.accessToken);
                onAuth(auth.user);
                const next = new URLSearchParams(location.search).get('next');
                navigate(
                  next && /^\/(invite|documents)\//.test(next) ? next : '/app',
                );
              }}
            />
          )}
          {register && (
            <label>
              Ваше имя
              <input
                {...field('name', {
                  required: register ? 'Введите имя' : false,
                  minLength: 2,
                })}
                required
                minLength={2}
                autoComplete="name"
                placeholder="Например, Анна Иванова"
              />
            </label>
          )}
          {!reset && (
            <label>
              Электронная почта
              <input
                {...field('email', {
                  required: !reset ? 'Введите email' : false,
                })}
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
              />
            </label>
          )}
          {!recovery && (
            <>
              <label>
                Пароль
                <PasswordInput
                  {...field('password', {
                    required: !recovery ? 'Введите пароль' : false,
                    minLength: 8,
                  })}
                  placeholder={
                    register || reset ? 'Не менее 8 символов' : 'Введите пароль'
                  }
                  required
                  minLength={8}
                  autoComplete={
                    register || reset ? 'new-password' : 'current-password'
                  }
                />
              </label>
              {(register || reset) && (
                <label>
                  Повторите пароль
                  <PasswordInput
                    {...field('confirm', {
                      required: register || reset ? 'Повторите пароль' : false,
                    })}
                    visibilityLabel="повторный пароль"
                    placeholder="Введите пароль ещё раз"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </label>
              )}
            </>
          )}
          {Object.keys(errors).length > 0 && (
            <p role="alert">Проверьте обязательные поля формы.</p>
          )}
          <button className="primary" disabled={isLoading}>
            {isLoading
              ? 'Подождите…'
              : register
                ? 'Создать аккаунт'
                : recovery
                  ? 'Отправить письмо'
                  : reset
                    ? 'Сохранить пароль'
                    : 'Войти'}
          </button>
          <p>
            <Link to={register ? '/login' : '/register'}>
              {register
                ? 'Уже есть аккаунт? Войти'
                : 'Нет аккаунта? Зарегистрироваться'}
            </Link>
          </p>
          <Link to="/forgot-password">Не помню пароль</Link>
        </form>
      </main>
    </div>
  );
}
