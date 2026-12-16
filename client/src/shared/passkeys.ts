import { errorText } from './errors';
export interface PasskeyMetadata {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  deviceType: string;
  backedUp: boolean;
}
export function passkeyUnavailableReason(): string | null {
  if (!window.isSecureContext)
    return 'Для Passkey откройте приложение по HTTPS или на localhost.';
  if (!('PublicKeyCredential' in window) || !navigator.credentials?.get)
    return 'Этот браузер не поддерживает Passkey. Вы можете войти с паролем.';
  return null;
}
export function passkeyErrorText(error: unknown): string {
  const name =
    error instanceof Error
      ? error.name
      : (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError' || name === 'AbortError')
    return 'Подтверждение отменено или время ожидания истекло. Попробуйте ещё раз.';
  if (name === 'InvalidStateError')
    return 'Этот Passkey уже добавлен. Выберите другой ключ или устройство.';
  if (name === 'SecurityError')
    return 'Адрес сайта не совпадает с настройками Passkey. Откройте приложение по основному адресу.';
  if (name === 'NotSupportedError')
    return 'На этом устройстве не удалось создать Passkey. Попробуйте другой браузер или ключ безопасности.';
  return errorText(error);
}
