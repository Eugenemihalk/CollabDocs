import { useEffect, useState } from 'react';
import { accessToken, type User } from '../shared/api';
export default function Avatar({ user }: { user: User }) {
  const [url, setUrl] = useState('');
  const source = user.avatarUrl;
  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    let objectUrl = '';
    void fetch(source, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Image unavailable');
        return response.blob();
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);
  return url ? (
    <img className="avatar" src={url} alt={user.name} />
  ) : (
    <span className="avatar">{user.name[0]}</span>
  );
}
