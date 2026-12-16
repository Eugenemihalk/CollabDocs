import * as Dialog from '@radix-ui/react-dialog';
import { useTheme } from '../shared/useTheme';
import Avatar from '../widgets/Avatar';
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  Home,
  FileText,
  Users,
  Clock,
  Star,
  Folder,
  Trash2,
  Settings,
  Bell,
  Search,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  LayoutGrid,
  List,
  MoreHorizontal,
  ArrowRight,
  Files,
} from 'lucide-react';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { Logo } from '../widgets/Logo';
import SettingsPage from './Settings';
import { errorText } from '../shared/errors';
import { folderDepth } from '../shared/document-utils';
import {
  useGetQuery,
  useMutateMutation,
  api,
  getRealtimeToken,
  type User,
  type Doc,
  type Folder as FolderType,
} from '../shared/api';
import { store } from '../app/store';
const nav = [
  ['', 'Главная', Home],
  ['documents', 'Мои документы', FileText],
  ['shared', 'Доступные мне', Users],
  ['recent', 'Недавние', Clock],
  ['favorites', 'Избранное', Star],
  ['trash', 'Корзина', Trash2],
] as const;
export default function Workspace({
  user: initialUser,
  logout,
}: {
  user: User;
  logout: () => void;
}) {
  const { data: profile } = useGetQuery('/users/me');
  const user = (profile as User) || initialUser;
  const loc = useLocation();
  const navigate = useNavigate();
  const section = loc.pathname.split('/')[2] || '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [search, section]);
  const [sort, setSort] = useState('updatedAt');
  const [grid, setGrid] = useState(localStorage.getItem('view') === 'grid');
  const [mobile, setMobile] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobile(false);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('keydown', key);
    };
  }, []);
  const [dark, setDark] = useTheme();
  const [folderId, setFolderId] = useState('');
  const [mutate] = useMutateMutation();
  useEffect(() => {
    const socket = io({
      auth: (callback) => {
        void getRealtimeToken()
          .then((token) => callback({ token }))
          .catch(() => callback({ token: '' }));
      },
    });
    socket.on('notification', () => {
      store.dispatch(api.util.invalidateTags(['Data']));
      toast.info('Новое уведомление');
    });
    return () => {
      socket.disconnect();
    };
  }, []);
  const {
    data: raw,
    isLoading,
    isError,
  } = useGetQuery(
    `/documents?offset=${page * 100}&q=${encodeURIComponent(search)}&filter=${section}&sort=${sort}${folderId ? `&folderId=${folderId}` : ''}`,
  );
  const docs = (
    Array.isArray(raw) ? raw : (raw as { items?: Doc[] })?.items || []
  ) as Doc[];
  const { data: folders } = useGetQuery('/folders');
  const { data: notes } = useGetQuery('/notifications');
  const create = async () => {
    try {
      const d = (await mutate({
        url: '/documents',
        body: { title: 'Новый документ', ...(folderId ? { folderId } : {}) },
      }).unwrap()) as Doc;
      navigate(`/documents/${d.id}`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const act = async (url: string, method = 'POST', body?: unknown) => {
    try {
      await mutate({ url, method, body }).unwrap();
      toast.success('Готово');
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const sidebar = (
    <aside className={`sidebar ${mobile ? 'open' : ''}`}>
      {mobile && <Dialog.Title className="sr-only">Навигация</Dialog.Title>}
      <Dialog.Close asChild>
        <button
          type="button"
          className="sidebarclose"
          aria-label="Закрыть меню"
        >
          <X size={20} />
        </button>
      </Dialog.Close>
      <button
        className="sidebarcollapse"
        title="Свернуть навигацию"
        onClick={() => setCollapsed(!collapsed)}
      >
        <Menu size={17} />
      </button>
      <Logo />
      <button className="primary" onClick={create}>
        <Plus size={18} /> Создать документ
      </button>
      <nav>
        {nav.map(([path, label, Icon]) => (
          <Link
            className={section === path ? 'active' : ''}
            key={path}
            to={`/app/${path}`}
            onClick={() => {
              setMobile(false);
              setFolderId('');
            }}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="folderheading">
        <span>Папки</span>
        <button
          aria-label="Создать папку"
          onClick={() => {
            const name = prompt('Название папки');
            if (name) void act('/folders', 'POST', { name });
          }}
        >
          <Plus size={17} />
        </button>
      </div>
      {((folders as FolderType[]) || []).map((f) => (
        <div
          key={f.id}
          className="folderrow"
          style={{
            paddingLeft: folderDepth(f.id, folders as FolderType[]) * 12,
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const documentId = e.dataTransfer.getData('documentId');
            const folder = e.dataTransfer.getData('folderId');
            if (documentId)
              void act(`/documents/${documentId}`, 'PATCH', {
                folderId: f.id,
              });
            if (folder)
              void act(`/folders/${folder}`, 'PATCH', { parentId: f.id });
          }}
          draggable
          onDragStart={(e) => e.dataTransfer.setData('folderId', f.id)}
        >
          <button
            onClick={() => {
              setMobile(false);
              setFolderId(f.id);
              navigate('/app/documents');
            }}
          >
            <Folder size={17} color={f.color} />
            {f.parentId ? '↳ ' : ''}
            {f.name}
          </button>
          <details>
            <summary aria-label="Действия папки">
              <MoreHorizontal size={15} />
            </summary>
            <div className="dropdown">
              <button
                onClick={() => {
                  const name = prompt('Новое название', f.name);
                  if (name) void act(`/folders/${f.id}`, 'PATCH', { name });
                }}
              >
                Переименовать
              </button>
              <button
                onClick={() => {
                  const name = prompt(
                    'Название родительской папки (пусто — корень)',
                  );
                  if (name !== null) {
                    const parent = (folders as FolderType[]).find(
                      (x) => x.name === name,
                    );
                    void act(`/folders/${f.id}`, 'PATCH', {
                      parentId: parent?.id || null,
                    });
                  }
                }}
              >
                Переместить
              </button>
              <button
                onClick={() => {
                  const color = prompt('Цвет папки в HEX', f.color);
                  if (color) void act(`/folders/${f.id}`, 'PATCH', { color });
                }}
              >
                Цвет
              </button>
              <button
                onClick={() =>
                  confirm('Удалить папку?') &&
                  void act(`/folders/${f.id}`, 'DELETE')
                }
              >
                Удалить
              </button>
            </div>
          </details>
        </div>
      ))}
      <div className="sidebarbottom">
        <Link to="/app/settings" onClick={() => setMobile(false)}>
          <Settings size={18} />
          Настройки
        </Link>
        <button onClick={() => setDark(!dark)}>
          {dark ? <Sun size={18} /> : <Moon size={18} />}{' '}
          {dark ? 'Светлая' : 'Тёмная'} тема
        </button>
        <div className="profile">
          <Avatar user={user} />
          <div>
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button
            title="Выйти"
            onClick={() => void act('/auth/logout').then(logout)}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
  return (
    <Dialog.Root open={mobile} onOpenChange={setMobile}>
      <div className={`workspace ${collapsed ? 'collapsed' : ''}`}>
        {mobile ? (
          <Dialog.Portal>
            <Dialog.Overlay className="sidebaroverlay" />
            <Dialog.Content asChild aria-describedby={undefined}>
              {sidebar}
            </Dialog.Content>
          </Dialog.Portal>
        ) : (
          sidebar
        )}
        <div className="workbody">
          <header className="topbar">
            <Dialog.Trigger asChild>
              <button type="button" className="mobiletoggle" aria-label="Меню">
                <Menu />
              </button>
            </Dialog.Trigger>
            <span>
              Рабочее пространство{' '}
              <span className="subtle">
                {' '}
                / {nav.find((n) => n[0] === section)?.[1] || 'Настройки'}
              </span>
            </span>
            <div>
              <Link aria-label="Уведомления" to="/app/notifications">
                <Bell size={20} />
              </Link>
              <Avatar user={user} />
            </div>
          </header>
          <main className="workmain">
            {!online && (
              <div role="status" className="offline">
                Нет соединения с сетью. Дождитесь подключения перед изменением
                документов.
              </div>
            )}
            {section === 'settings' ? (
              <SettingsPage user={user} />
            ) : section === 'notifications' ? (
              <>
                <h1>Уведомления</h1>
                <button onClick={() => void act('/notifications/read-all')}>
                  Прочитать все
                </button>
                {(
                  (notes as {
                    id: string;
                    title: string;
                    message: string;
                    read?: boolean;
                  }[]) || []
                ).map((n) => (
                  <article className="notification" key={n.id}>
                    <h3>{n.title}</h3>
                    <p>{n.message}</p>
                    <button
                      disabled={!!n.read}
                      onClick={() =>
                        void act(`/notifications/${n.id}/read`, 'PATCH')
                      }
                    >
                      Прочитано
                    </button>
                  </article>
                ))}
              </>
            ) : (
              <>
                <div className="pageheading">
                  <div>
                    <h1>
                      {section
                        ? nav.find((n) => n[0] === section)?.[1]
                        : `Здравствуйте, ${user.name.split(' ')[0]}`}
                    </h1>
                    <p className="subtle">
                      {section === 'trash'
                        ? 'Удалённые документы можно восстановить.'
                        : 'Ваши идеи, документы и совместная работа.'}
                    </p>
                  </div>
                  <button className="primary" onClick={create}>
                    <Plus size={18} />
                    Новый документ
                  </button>
                </div>
                {!section && (
                  <div className="quickstart">
                    <div>
                      <FileText size={30} />
                      <h2>С чего начнём сегодня?</h2>
                      <p>Чистый лист для новой идеи или большого проекта.</p>
                    </div>
                    <button onClick={create}>
                      Создать документ <ArrowRight size={17} />
                    </button>
                  </div>
                )}
                <div className="listbar">
                  <label className="search">
                    <Search size={18} />
                    <input
                      aria-label="Поиск документов"
                      placeholder="Найти документ…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label="Сортировка"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="updatedAt">Сначала изменённые</option>
                    <option value="title">По названию</option>
                    <option value="createdAt">Сначала новые</option>
                    <option value="lastOpenedAt">Недавно открытые</option>
                  </select>
                  <button
                    title="Сменить вид"
                    onClick={() => {
                      setGrid(!grid);
                      localStorage.setItem('view', !grid ? 'grid' : 'list');
                    }}
                  >
                    {grid ? <List size={19} /> : <LayoutGrid size={19} />}
                  </button>
                </div>
                {isLoading ? (
                  <div className="skeleton" />
                ) : isError ? (
                  <div className="empty">
                    Не удалось загрузить документы.{' '}
                    <button onClick={() => location.reload()}>Повторить</button>
                  </div>
                ) : !docs.length ? (
                  <div className="empty">
                    <Files size={42} />
                    <h2>
                      {search
                        ? 'Ничего не найдено'
                        : 'Здесь пока нет документов'}
                    </h2>
                    <p>Создайте первый документ, чтобы начать работу.</p>
                    <button onClick={create}>Создать документ</button>
                  </div>
                ) : (
                  <div className={grid ? 'docgrid' : 'doclist'}>
                    {!grid && (
                      <div className="tablehead">
                        <span>Название документа</span>
                        <span>Изменён</span>
                        <span>Действия</span>
                      </div>
                    )}
                    {docs.map((d) => (
                      <div
                        className="docrow"
                        key={d.id}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData('documentId', d.id)
                        }
                      >
                        <Link to={`/documents/${d.id}`} className="docname">
                          <span className="docicon">
                            <FileText size={23} />
                          </span>
                          <div>
                            <strong>{d.title}</strong>
                            <small>
                              {grid
                                ? d.preview || 'Начните писать…'
                                : d.role === 'OWNER'
                                  ? 'Личный документ'
                                  : 'Совместный документ'}
                            </small>
                          </div>
                        </Link>
                        <time>
                          {new Date(d.updatedAt).toLocaleDateString('ru-RU')}
                        </time>
                        <div className="docactions">
                          <button
                            title="Избранное"
                            onClick={() =>
                              void act(`/documents/${d.id}/favorite`)
                            }
                          >
                            <Star
                              size={18}
                              fill={d.favorite ? 'currentColor' : 'none'}
                            />
                          </button>
                          <details>
                            <summary aria-label="Действия документа">
                              <MoreHorizontal size={20} />
                            </summary>
                            <div className="dropdown">
                              {section === 'trash' ? (
                                <>
                                  <button
                                    onClick={() =>
                                      void act(`/documents/${d.id}/restore`)
                                    }
                                  >
                                    Восстановить
                                  </button>
                                  <button
                                    onClick={() =>
                                      confirm('Удалить навсегда?') &&
                                      void act(
                                        `/documents/${d.id}/permanent`,
                                        'DELETE',
                                      )
                                    }
                                  >
                                    Удалить навсегда
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      const title = prompt(
                                        'Название документа',
                                        d.title,
                                      );
                                      if (title)
                                        void act(
                                          `/documents/${d.id}`,
                                          'PATCH',
                                          {
                                            title,
                                          },
                                        );
                                    }}
                                  >
                                    Переименовать
                                  </button>
                                  <button
                                    onClick={() =>
                                      void act(`/documents/${d.id}/duplicate`)
                                    }
                                  >
                                    Дублировать
                                  </button>
                                  <button
                                    onClick={() => {
                                      const name = prompt(
                                        'Название папки (пусто — без папки)',
                                      );
                                      if (name !== null) {
                                        const f = (
                                          folders as FolderType[]
                                        ).find((x) => x.name === name);
                                        void act(
                                          `/documents/${d.id}`,
                                          'PATCH',
                                          {
                                            folderId: f?.id || null,
                                          },
                                        );
                                      }
                                    }}
                                  >
                                    Переместить
                                  </button>
                                  <button
                                    onClick={() =>
                                      confirm('Переместить в корзину?') &&
                                      void act(`/documents/${d.id}`, 'DELETE')
                                    }
                                  >
                                    В корзину
                                  </button>
                                </>
                              )}
                            </div>
                          </details>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {docs.length > 0 && (
                  <div className="pagination">
                    <button
                      disabled={page === 0}
                      onClick={() => setPage(page - 1)}
                    >
                      Назад
                    </button>
                    <span>Страница {page + 1}</span>
                    <button
                      disabled={docs.length < 100}
                      onClick={() => setPage(page + 1)}
                    >
                      Далее
                    </button>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </Dialog.Root>
  );
}
