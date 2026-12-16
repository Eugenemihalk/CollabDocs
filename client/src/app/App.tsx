import { useState, useEffect, lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useMutateMutation, setToken, api, type User } from '../shared/api';
import { store } from './store';
import Landing from '../pages/Landing';
import Auth from '../pages/Auth';
import Workspace from '../pages/Workspace';
import Invite from '../pages/Invite';
export { errorText } from '../shared/errors';
export { default as Auth } from '../pages/Auth';
const Editor = lazy(() => import('../pages/Editor'));
export default function App() {
  const route = useLocation();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mutate] = useMutateMutation();
  useEffect(() => {
    mutate({ url: '/auth/refresh' })
      .unwrap()
      .then((r) => {
        const a = r as { accessToken: string; user: User };
        setToken(a.accessToken);
        setUser(a.user);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [mutate]);
  if (!ready && route.pathname !== '/')
    return (
      <div className="loading flex items-center justify-center">
        Загружаем пространство…
      </div>
    );
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/app" /> : <Landing />} />
      <Route path="/login" element={<Auth onAuth={setUser} />} />
      <Route path="/register" element={<Auth register onAuth={setUser} />} />
      <Route
        path="/forgot-password"
        element={<Auth recovery onAuth={setUser} />}
      />
      <Route path="/reset-password" element={<Auth reset onAuth={setUser} />} />
      <Route
        path="/app/*"
        element={
          user ? (
            <Workspace
              user={user}
              logout={() => {
                setUser(null);
                setToken('');
                store.dispatch(api.util.resetApiState());
              }}
            />
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      <Route
        path="/invite/:token"
        element={
          user ? (
            <Invite />
          ) : (
            <Navigate
              to={`/login?next=${encodeURIComponent(location.pathname)}`}
            />
          )
        }
      />
      <Route
        path="/documents/:id"
        element={
          user ? (
            <Suspense
              fallback={
                <div className="loading flex items-center justify-center">
                  Открываем редактор…
                </div>
              }
            >
              <Editor user={user} />
            </Suspense>
          ) : (
            <Navigate to="/login" />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
