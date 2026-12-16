import { useEffect, useRef, useState } from 'react';
import {
  WebAuthnAbortService,
  startAuthentication,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { Fingerprint, LoaderCircle } from 'lucide-react';
import { useMutateMutation, type User } from '../shared/api';
import { passkeyErrorText, passkeyUnavailableReason } from '../shared/passkeys';
export default function PasskeyLogin({
  onAuth,
  disabled = false,
}: {
  onAuth: (auth: { user: User; accessToken: string }) => void;
  disabled?: boolean;
}) {
  const [mutate] = useMutateMutation();
  const [busy, setBusy] = useState(false);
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
    <div className="passkey-login">
      <button
        type="button"
        className="passkey-login-button"
        disabled={disabled || busy || !!unavailable}
        aria-describedby="passkey-login-hint"
        onClick={async () => {
          if (pending.current) return;
          pending.current = true;
          setBusy(true);
          setError('');
          try {
            const optionsJSON = (await mutate({
              url: '/auth/passkeys/options',
            }).unwrap()) as PublicKeyCredentialRequestOptionsJSON;
            if (!active.current) return;
            const response = await startAuthentication({ optionsJSON });
            const auth = (await mutate({
              url: '/auth/passkeys/verify',
              body: { response },
            }).unwrap()) as { user: User; accessToken: string };
            if (active.current) onAuth(auth);
          } catch (error) {
            if (active.current) setError(passkeyErrorText(error));
          } finally {
            pending.current = false;
            if (active.current) setBusy(false);
          }
        }}
      >
        {busy ? (
          <LoaderCircle className="spin" size={19} />
        ) : (
          <Fingerprint size={20} />
        )}{' '}
        {busy ? 'Подтвердите на устройстве…' : 'Войти с Passkey'}
      </button>
      <p id="passkey-login-hint" className="passkey-hint">
        {unavailable ||
          'PIN-код, лицо или отпечаток пальца — на вашем устройстве.'}
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="auth-divider">
        <span>или с паролем</span>
      </div>
    </div>
  );
}
