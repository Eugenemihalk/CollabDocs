import PasskeyManager from '../widgets/PasskeyManager';
import { PasswordInput } from '../shared/PasswordInput';
import { toast } from 'sonner';
import { errorText } from '../shared/errors';
import { useMutateMutation, type User } from '../shared/api';
export default function SettingsPage({ user }: { user: User }) {
  const [mutate, { isLoading }] = useMutateMutation();
  return (
    <div className="settings">
      <h1>Настройки профиля</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          try {
            await mutate({
              url: '/users/me',
              method: 'PATCH',
              body: { name: f.get('name') },
            }).unwrap();
            toast.success('Профиль обновлён');
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      >
        <label>
          Имя
          <input
            name="name"
            defaultValue={user.name}
            placeholder="Ваше имя"
            autoComplete="name"
            required
            minLength={2}
          />
        </label>
        <label>
          Электронная почта
          <input value={user.email} disabled />
        </label>
        <button className="primary" disabled={isLoading}>
          Сохранить изменения
        </button>
      </form>
      <hr />
      <label>
        Аватар
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) {
              const form = new FormData();
              form.append('file', file);
              try {
                const uploaded = (await mutate({
                  url: '/files',
                  body: form,
                }).unwrap()) as { url: string };
                await mutate({
                  url: '/users/me',
                  method: 'PATCH',
                  body: { avatarUrl: uploaded.url },
                }).unwrap();
                toast.success('Аватар обновлён');
              } catch (error) {
                toast.error(errorText(error));
              }
            }
          }}
        />
      </label>
      <hr />
      <PasskeyManager />
      <hr />
      <h2>Пароль и сессии</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          try {
            await mutate({
              url: '/users/me/password',
              body: {
                currentPassword: f.get('currentPassword'),
                password: f.get('password'),
              },
            }).unwrap();
            toast.success('Пароль изменён');
            form.reset();
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      >
        <label>
          Текущий пароль
          <PasswordInput
            name="currentPassword"
            visibilityLabel="текущий пароль"
            placeholder="Введите текущий пароль"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          Новый пароль
          <PasswordInput
            name="password"
            visibilityLabel="новый пароль"
            placeholder="Не менее 8 символов"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </label>
        <button>Изменить пароль</button>
      </form>
      <button
        onClick={async () => {
          try {
            await mutate({ url: '/auth/logout-all' }).unwrap();
            toast.success('Сессии завершены');
          } catch (e) {
            toast.error(errorText(e));
          }
        }}
      >
        Завершить все сессии
      </button>
    </div>
  );
}
