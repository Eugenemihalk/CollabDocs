import { useEffect, useRef, useState } from 'react';
import {
  WebAuthnAbortService,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
} from '@simplewebauthn/browser';
import {
  Fingerprint,
  Plus,
  Trash2,
  LoaderCircle,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useGetQuery, useMutateMutation } from '../shared/api';
import {
  passkeyErrorText,
  passkeyUnavailableReason,
  type PasskeyMetadata,
} from '../shared/passkeys';
export default function PasskeyManager() {
  const { data, isLoading, isError, refetch } =
    useGetQuery('/users/me/passkeys');
  const keys = (data || []) as PasskeyMetadata[];
  const [mutate] = useMutateMutation();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (pending.current) WebAuthnAbortService.cancelCeremony();
    };
  }, []);
  const unavailable = passkeyUnavailableReason();
  return (
    <section className="passkey-manager" aria-labelledby="passkey-title">
      <div className="passkey-heading">
        <span className="passkey-heading-icon">
          <Fingerprint size={24} />
        </span>
        <div>
          <h2 id="passkey-title">Вход без пароля</h2>
          <p>Добавьте Passkey для быстрого и защищённого входа.</p>
        </div>
      </div>
      <p className="passkey-explainer">
        <ShieldCheck size={18} />
        <span>
          PIN-код, лицо или отпечаток пальца проверяет ваше устройство. Сервер
          получает только подтверждение — биометрические данные ему не
          передаются.
        </span>
      </p>
      {isLoading ? (
        <p className="subtle">Загружаем ваши ключи…</p>
      ) : isError ? (
        <p role="alert" className="form-error">
          Не удалось загрузить Passkey.{' '}
          <button type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </p>
      ) : keys.length ? (
        <ul className="passkey-list">
          {keys.map((key) => (
            <li key={key.id}>
              <KeyRound size={20} className="passkey-key-icon" />
              <div>
                <strong>{key.name}</strong>
                <p>
                  Добавлен {new Date(key.createdAt).toLocaleDateString('ru-RU')}
                </p>
                <small>
                  {key.lastUsedAt
                    ? `Последний вход: ${new Date(key.lastUsedAt).toLocaleString('ru-RU')}`
                    : 'Ещё не использовался для входа'}
                </small>
              </div>
              <button
                type="button"
                className="passkey-revoke"
                aria-label={`Удалить Passkey «${key.name}»`}
                title="Удалить ключ"
                disabled={!!busy}
                onClick={async () => {
                  if (
                    pending.current ||
                    !confirm(
                      `Удалить Passkey «${key.name}»? Вход с этим ключом перестанет работать.`,
                    )
                  )
                    return;
                  pending.current = true;
                  setBusy(key.id);
                  setError('');
                  try {
                    await mutate({
                      url: `/users/me/passkeys/${key.id}`,
                      method: 'DELETE',
                    }).unwrap();
                    toast.success('Passkey удалён');
                  } catch (error) {
                    if (active.current) setError(passkeyErrorText(error));
                  } finally {
                    pending.current = false;
                    setBusy('');
                  }
                }}
              >
                {busy === key.id ? (
                  <LoaderCircle className="spin" size={17} />
                ) : (
                  <Trash2 size={17} />
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="passkey-empty">
          <KeyRound size={22} />
          <p>
            Passkey пока нет. Добавьте ключ этого устройства или менеджера
            паролей.
          </p>
        </div>
      )}
      <form
        className="passkey-add-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending.current || unavailable) return;
          const label = name.trim();
          if (!label) {
            setError('Укажите название ключа, чтобы отличать его от других.');
            return;
          }
          pending.current = true;
          setBusy('add');
          setError('');
          try {
            const optionsJSON = (await mutate({
              url: '/users/me/passkeys/options',
            }).unwrap()) as PublicKeyCredentialCreationOptionsJSON;
            if (!active.current) return;
            const response = await startRegistration({ optionsJSON });
            await mutate({
              url: '/users/me/passkeys/verify',
              body: { response, name: label },
            }).unwrap();
            setName('');
            toast.success(
              'Passkey добавлен. Теперь с ним можно входить без пароля.',
            );
          } catch (error) {
            if (active.current) setError(passkeyErrorText(error));
          } finally {
            pending.current = false;
            setBusy('');
          }
        }}
      >
        <label>
          Название Passkey
          <input
            name="passkeyName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Например, мой ноутбук"
            maxLength={80}
            required
            disabled={!!busy || !!unavailable}
            autoComplete="off"
          />
        </label>
        <button className="primary" disabled={!!busy || !!unavailable}>
          {busy === 'add' ? (
            <LoaderCircle className="spin" size={17} />
          ) : (
            <Plus size={17} />
          )}{' '}
          {busy === 'add' ? 'Подтвердите на устройстве…' : 'Добавить Passkey'}
        </button>
      </form>
      {unavailable && <p className="passkey-hint">{unavailable}</p>}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
