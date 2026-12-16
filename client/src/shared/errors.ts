export function errorText(e: unknown) {
  return (
    (e as { data?: { error?: { message?: string }; message?: string } })?.data
      ?.error?.message ||
    (e as { data?: { message?: string } })?.data?.message ||
    'Не удалось выполнить действие. Проверьте соединение.'
  );
}
