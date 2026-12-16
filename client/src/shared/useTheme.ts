import { useEffect, useState } from 'react';
/** The landing and workspace use the same persisted preference. */
export function useTheme() {
  const [dark, setDark] = useState(
    () => localStorage.getItem('theme') === 'dark',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === 'theme') setDark(event.newValue === 'dark');
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);
  return [dark, setDark] as const;
}
