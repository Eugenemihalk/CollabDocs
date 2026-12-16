import { can, type DocumentEvent } from '@collabdocs/shared';
import PanelShell from '../widgets/PanelShell';
import { countWords } from '../shared/document-utils';
import { BubbleMenu } from '@tiptap/react/menus';
import { api, getRealtimeToken } from '../shared/api';
import { store } from '../app/store';
import FontFamily from '@tiptap/extension-font-family';
import { TableKit } from '@tiptap/extension-table';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TextStyle, FontSize } from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import { io } from 'socket.io-client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { HocuspocusProvider } from '@hocuspocus/provider';
import * as Y from 'yjs';
import {
  ArrowLeft,
  Star,
  History,
  MessageSquare,
  Share2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Quote,
  Code,
  Undo,
  Redo,
  Printer,
  Maximize,
  X,
  Check,
  Link as LinkIcon,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useGetQuery,
  useMutateMutation,
  type User,
  type Doc,
} from '../shared/api';
import { errorText } from '../shared/errors';
export default function EditorPage({ user }: { user: User }) {
  const { id } = useParams();
  const { data, error } = useGetQuery(`/documents/${id}`);
  if (error)
    return (
      <div className="empty">
        Документ недоступен. <Link to="/app">Вернуться</Link>
      </div>
    );
  if (!data) return <div className="loading">Открываем документ…</div>;
  return (
    <DocumentEditor
      key={`${id}:${(data as Doc).generation}`}
      doc={data as Doc}
      user={user}
    />
  );
}
function DocumentEditor({ doc, user }: { doc: Doc; user: User }) {
  const [panel, setPanel] = useState('');
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPanel('');
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const [revision, setRevision] = useState(0);
  void revision;
  const [connected, setConnected] = useState(false);
  const [synced, setSynced] = useState(false);
  const [saved, setSaved] = useState(false);
  const [people, setPeople] = useState<string[]>([]);
  const [slash, setSlash] = useState(false);
  const [linkRole, setLinkRole] = useState('VIEWER');
  const [versionPreview, setVersionPreview] = useState('');
  const [title, setTitle] = useState(doc.title);
  const [savingTitle, setSavingTitle] = useState(false);
  const titleField = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const resize = () => {
      if (!titleField.current) return;
      titleField.current.style.height = 'auto';
      titleField.current.style.height = `${titleField.current.scrollHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [title]);
  useEffect(() => setTitle(doc.title), [doc.title]);
  const [mutate] = useMutateMutation();
  const base = `/documents/${doc.id}`;
  const writable = can(doc.role, 'edit');
  const ydoc = useMemo(() => new Y.Doc(), []);
  const provider = useMemo(
    () =>
      new HocuspocusProvider({
        url: `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/collaboration`,
        name: `${doc.id}:${doc.generation}`,
        document: ydoc,
        token: getRealtimeToken,
        onStatus: ({ status }) => setConnected(status === 'connected'),
        onSynced: () => setSynced(true),
        onAuthenticationFailed: () => {
          toast.error(
            'Соединение отклонено: проверьте доступ и обновите страницу',
          );
        },
      }),
    [doc.id, doc.generation, ydoc],
  );
  useEffect(
    () => () => {
      provider.destroy();
      ydoc.destroy();
    },
    [provider, ydoc],
  );
  useEffect(() => {
    const socket = io({
      auth: (callback) => {
        void getRealtimeToken()
          .then((token) => callback({ token }))
          .catch(() => callback({ token: '' }));
      },
    });
    socket.on('document:saved', (event: DocumentEvent) => {
      if (event.documentId === doc.id) setSaved(true);
    });
    socket.on('comments:changed', () =>
      store.dispatch(api.util.invalidateTags(['Data'])),
    );
    socket.on('notification', () =>
      store.dispatch(api.util.invalidateTags(['Data'])),
    );
    socket.on('document:access-changed', () =>
      store.dispatch(api.util.invalidateTags(['Data'])),
    );
    const awareness = provider.awareness;
    const update = () =>
      setPeople(
        Array.from(awareness?.getStates().values() || [])
          .map((v) => (v.user as { name?: string })?.name || '')
          .filter(Boolean),
      );
    awareness?.on('change', update);
    return () => {
      socket.disconnect();
      awareness?.off('change', update);
    };
  }, [doc.id, provider]);
  const editor = useEditor({
    onUpdate: ({ editor }) => {
      setRevision((v) => v + 1);
      setSaved(false);
      setSlash(editor.getText().endsWith('/'));
    },
    extensions: [
      FontFamily,
      TableKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextStyle,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      StarterKit.configure({ undoRedo: false }),
      Collaboration.configure({ document: ydoc }),
      CollaborationCaret.configure({
        provider,
        user: { name: user.name, color: '#487dba' },
      }),
      Placeholder.configure({
        placeholder: 'Начните писать. Здесь рождаются общие идеи…',
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Image.configure({ allowBase64: true }),
    ],
    editable: writable,
  });
  useEffect(() => {
    editor?.setEditable(writable);
  }, [editor, writable]);
  const { data: raw, isError: panelError } = useGetQuery(
    `${base}/${panel === 'share' ? 'members' : panel === 'versions' ? 'versions' : panel === 'activity' ? 'activity' : 'comments'}`,
  );
  const items = (raw || []) as {
    id: string;
    name?: string;
    content?: string;
    createdAt?: string;
    user?: User;
    author?: User;
    role?: string;
    userId?: string;
    resolved?: boolean;
    preview?: string;
    action?: string;
    anchor?: string;
  }[];
  const action = async (url: string, method = 'POST', body?: unknown) => {
    try {
      const result = await mutate({ url, method, body }).unwrap();
      toast.success('Готово');
      return result;
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const saveTitle = async () => {
    if (!writable || savingTitle) return;
    const normalized = title.trim();
    if (!normalized) {
      setTitle(doc.title);
      toast.error('Название документа не может быть пустым');
      return;
    }
    setTitle(normalized);
    if (normalized === doc.title) return;
    setSavingTitle(true);
    try {
      await mutate({
        url: base,
        method: 'PATCH',
        body: { title: normalized },
      }).unwrap();
    } catch (error) {
      setTitle(doc.title);
      toast.error(errorText(error));
    } finally {
      setSavingTitle(false);
    }
  };
  const titleKeys = (
    event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setTitle(doc.title);
    }
  };
  return (
    <div className="editorpage">
      <header className="editorheader">
        <Link title="К документам" to="/app">
          <ArrowLeft size={21} />
        </Link>
        <input
          aria-label="Название документа"
          className="titleinput"
          value={title}
          readOnly={!writable || savingTitle}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={titleKeys}
          onBlur={() => void saveTitle()}
        />
        <span className="savestatus">
          {saved ? (
            <>
              <Check size={14} />
              Сохранено
            </>
          ) : connected && synced ? (
            'Все изменения отправлены'
          ) : (
            'Подключение…'
          )}
        </span>
        <span className="participants" title={people.join(', ')}>
          {people.slice(0, 3).map((p, i) => (
            <span className="avatar" key={i}>
              {p[0]}
            </span>
          ))}
        </span>
        <button
          title="Избранное"
          onClick={() => void action(`${base}/favorite`)}
        >
          <Star size={18} />
        </button>
        <button
          disabled={!can(doc.role, 'history')}
          title="История версий"
          onClick={() => setPanel(panel === 'versions' ? '' : 'versions')}
        >
          <History size={19} />
        </button>
        <button
          title="Журнал действий"
          onClick={() => setPanel(panel === 'activity' ? '' : 'activity')}
        >
          <History size={17} />
        </button>
        <button
          title="Комментарии"
          onClick={() => setPanel(panel === 'comments' ? '' : 'comments')}
        >
          <MessageSquare size={19} />
        </button>
        <button
          className="primary"
          onClick={() => setPanel(panel === 'share' ? '' : 'share')}
        >
          <Share2 size={16} />
          Поделиться
        </button>
      </header>
      <div className="toolbar">
        <button
          title="Отменить"
          disabled={!writable}
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo size={17} />
        </button>
        <button
          title="Повторить"
          disabled={!writable}
          onClick={() => editor?.chain().focus().redo().run()}
        >
          <Redo size={17} />
        </button>
        <select
          aria-label="Стиль текста"
          disabled={!writable}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (n)
              editor
                ?.chain()
                .focus()
                .toggleHeading({ level: n as 1 | 2 | 3 })
                .run();
            else editor?.chain().focus().setParagraph().run();
          }}
        >
          <option value="0">Обычный текст</option>
          <option value="1">Заголовок 1</option>
          <option value="2">Заголовок 2</option>
          <option value="3">Заголовок 3</option>
        </select>
        {[
          [Bold, 'Жирный', () => editor?.chain().focus().toggleBold().run()],
          [
            Italic,
            'Курсив',
            () => editor?.chain().focus().toggleItalic().run(),
          ],
          [
            Underline,
            'Подчёркнутый',
            () => editor?.chain().focus().toggleUnderline().run(),
          ],
          [
            List,
            'Маркированный список',
            () => editor?.chain().focus().toggleBulletList().run(),
          ],
          [
            ListOrdered,
            'Нумерованный список',
            () => editor?.chain().focus().toggleOrderedList().run(),
          ],
          [
            Quote,
            'Цитата',
            () => editor?.chain().focus().toggleBlockquote().run(),
          ],
          [Code, 'Код', () => editor?.chain().focus().toggleCodeBlock().run()],
          [
            LinkIcon,
            'Вставить ссылку',
            () => {
              const href = prompt('Адрес ссылки');
              if (href && /^https?:\/\//i.test(href))
                editor?.chain().focus().setLink({ href }).run();
            },
          ],
          [
            ImageIcon,
            'Вставить изображение',
            () => {
              const src = prompt('Адрес изображения (https)');
              if (src && /^https?:\/\//i.test(src))
                editor?.chain().focus().setImage({ src }).run();
            },
          ],
        ].map(([Icon, label, fn]) => {
          const I = Icon as typeof Bold;
          return (
            <button
              disabled={!writable}
              key={String(label)}
              title={String(label)}
              aria-label={String(label)}
              onClick={fn as () => void}
            >
              <I size={17} />
            </button>
          );
        })}
        <select
          disabled={!writable}
          aria-label="Выравнивание"
          onChange={(e) =>
            editor?.chain().focus().setTextAlign(e.target.value).run()
          }
        >
          <option value="left">По левому краю</option>
          <option value="center">По центру</option>
          <option value="right">По правому краю</option>
        </select>
        <input
          aria-label="Цвет текста"
          title="Цвет текста"
          disabled={!writable}
          type="color"
          defaultValue="#253044"
          onChange={(e) =>
            editor?.chain().focus().setColor(e.target.value).run()
          }
        />
        <input
          aria-label="Подсветка"
          title="Подсветка"
          disabled={!writable}
          type="color"
          defaultValue="#fff2ab"
          onChange={(e) =>
            editor
              ?.chain()
              .focus()
              .setHighlight({ color: e.target.value })
              .run()
          }
        />
        <select
          disabled={!writable}
          aria-label="Шрифт"
          onChange={(e) =>
            editor?.chain().focus().setFontFamily(e.target.value).run()
          }
        >
          <option value="Segoe UI">Segoe UI</option>
          <option value="Georgia">Georgia</option>
          <option value="monospace">Моноширинный</option>
        </select>
        <select
          disabled={!writable}
          aria-label="Размер шрифта"
          defaultValue="16px"
          onChange={(e) =>
            editor?.chain().focus().setFontSize(e.target.value).run()
          }
        >
          {[12, 14, 16, 18, 24, 32].map((n) => (
            <option key={n}>{n}px</option>
          ))}
        </select>
        <details>
          <summary
            aria-disabled={!writable}
            onClick={(e) => {
              if (!writable) e.preventDefault();
            }}
          >
            Вставка
          </summary>
          <div className="dropdown">
            <button
              onClick={() =>
                editor
                  ?.chain()
                  .focus()
                  .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                  .run()
              }
            >
              Таблица
            </button>
            <button onClick={() => editor?.chain().focus().addRowAfter().run()}>
              Добавить строку
            </button>
            <button
              onClick={() => editor?.chain().focus().addColumnAfter().run()}
            >
              Добавить столбец
            </button>
            <button onClick={() => editor?.chain().focus().deleteRow().run()}>
              Удалить строку
            </button>
            <button
              onClick={() => editor?.chain().focus().deleteColumn().run()}
            >
              Удалить столбец
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleTaskList().run()}
            >
              Список задач
            </button>
            <button
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            >
              Разделитель
            </button>
            <button
              onClick={() =>
                editor?.chain().focus().unsetAllMarks().clearNodes().run()
              }
            >
              Очистить форматирование
            </button>
            <button
              onClick={() => {
                const text = prompt('Найти в документе');
                if (text && editor) {
                  const positions: number[] = [];
                  editor.state.doc.descendants((node, pos) => {
                    if (node.isText) {
                      const index = (node.text || '').indexOf(text);
                      if (index >= 0) positions.push(pos + index);
                    }
                  });
                  if (positions.length)
                    editor
                      .chain()
                      .focus()
                      .setTextSelection({
                        from: positions[0],
                        to: positions[0] + text.length,
                      })
                      .run();
                  else toast.info('Текст не найден');
                }
              }}
            >
              Поиск
            </button>
          </div>
        </details>
        <label className="imageupload" title="Загрузить изображение">
          Изображение
          <input
            aria-label="Загрузить изображение"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={!writable}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 2 * 1024 * 1024) {
                toast.error('Размер изображения не должен превышать 2 МБ');
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string')
                  editor
                    ?.chain()
                    .focus()
                    .setImage({ src: reader.result })
                    .run();
              };
              reader.readAsDataURL(file);
            }}
          />
        </label>
        <button title="Печать в PDF" onClick={() => window.print()}>
          <Printer size={17} />
        </button>
        <button
          title="Полноэкранный режим"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void document.documentElement.requestFullscreen();
          }}
        >
          <Maximize size={17} />
        </button>
      </div>
      <div className="editorlayout">
        <main className="canvas">
          <article className="paper">
            <textarea
              ref={titleField}
              aria-label="Заголовок документа"
              className="document-title"
              rows={1}
              value={title}
              placeholder="Название документа"
              readOnly={!writable || savingTitle}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={titleKeys}
              onBlur={() => void saveTitle()}
            />
            <EditorContent editor={editor} />
            {editor && writable && (
              <BubbleMenu editor={editor}>
                <div className="bubblemenu">
                  <button
                    onClick={() => editor.chain().focus().toggleBold().run()}
                  >
                    Жирный
                  </button>
                  <button
                    onClick={() => editor.chain().focus().toggleItalic().run()}
                  >
                    Курсив
                  </button>
                  <button
                    onClick={() => {
                      setPanel('comments');
                    }}
                  >
                    Обсудить
                  </button>
                </div>
              </BubbleMenu>
            )}
            {slash && (
              <div className="slashmenu">
                {['Заголовок', 'Список задач', 'Таблица'].map((label, i) => (
                  <button
                    key={label}
                    onClick={() => {
                      editor
                        ?.chain()
                        .focus()
                        .deleteRange({
                          from: editor.state.selection.from - 1,
                          to: editor.state.selection.from,
                        })
                        .run();
                      if (i === 0)
                        editor
                          ?.chain()
                          .focus()
                          .toggleHeading({ level: 2 })
                          .run();
                      if (i === 1)
                        editor?.chain().focus().toggleTaskList().run();
                      if (i === 2)
                        editor
                          ?.chain()
                          .focus()
                          .insertTable({ rows: 3, cols: 3 })
                          .run();
                      setSlash(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </article>
        </main>
        {panel && (
          <PanelShell modal={panel === 'share'} onClose={() => setPanel('')}>
            <div className="panelheading">
              <h2>
                {panel === 'comments'
                  ? 'Комментарии'
                  : panel === 'versions'
                    ? 'История версий'
                    : panel === 'activity'
                      ? 'Журнал действий'
                      : 'Совместный доступ'}
              </h2>
              <button aria-label="Закрыть панель" onClick={() => setPanel('')}>
                <X size={18} />
              </button>
            </div>
            {panel === 'share' ? (
              <>
                <p className="subtle">
                  Пригласите коллегу по электронной почте.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void action(
                      `${base}/${f.get('invite') ? 'invitations' : 'members'}`,
                      'POST',
                      { email: f.get('email'), role: f.get('role') },
                    );
                  }}
                >
                  <label>
                    Электронная почта
                    <input
                      type="email"
                      name="email"
                      placeholder="colleague@example.com"
                      autoComplete="email"
                      required
                    />
                  </label>
                  <select name="role">
                    <option value="EDITOR">Редактор</option>
                    <option value="COMMENTER">Комментатор</option>
                    <option value="VIEWER">Читатель</option>
                  </select>
                  <label className="checkbox">
                    <input name="invite" type="checkbox" />
                    Отправить приглашение по почте
                  </label>
                  <button
                    disabled={!can(doc.role, 'manage')}
                    className="primary"
                  >
                    Пригласить
                  </button>
                </form>
                <select
                  aria-label="Роль ссылки"
                  value={linkRole}
                  onChange={(e) => setLinkRole(e.target.value)}
                >
                  <option value="VIEWER">Чтение</option>
                  <option value="COMMENTER">Комментирование</option>
                  <option value="EDITOR">Редактирование</option>
                </select>
                <button
                  onClick={async () => {
                    const result = (await action(
                      `${base}/invitations`,
                      'POST',
                      { role: linkRole },
                    )) as { url?: string };
                    if (result?.url) {
                      await navigator.clipboard.writeText(result.url);
                      toast.success('Ссылка скопирована');
                    }
                  }}
                >
                  Создать ссылку
                </button>
              </>
            ) : panel === 'comments' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action(`${base}/comments`, 'POST', {
                    content: f.get('content'),
                    anchor: editor?.state.selection.empty
                      ? null
                      : JSON.stringify({
                          kind: 'yjs-block',
                          position: Y.relativePositionToJSON(
                            Y.createRelativePositionFromTypeIndex(
                              ydoc.getXmlFragment('default'),
                              editor?.state.doc
                                .resolve(editor.state.selection.from)
                                .index(0) || 0,
                            ),
                          ),
                          text: editor?.state.doc.textBetween(
                            editor.state.selection.from,
                            editor.state.selection.to,
                          ),
                        }),
                  });
                  e.currentTarget.reset();
                }}
              >
                <textarea
                  name="content"
                  placeholder="Напишите комментарий…"
                  required
                  maxLength={5000}
                />
                <button
                  disabled={!can(doc.role, 'comment')}
                  className="primary"
                >
                  Отправить
                </button>
              </form>
            ) : panel === 'versions' ? (
              <button
                className="primary"
                onClick={() => {
                  const name = prompt('Название версии');
                  if (name) void action(`${base}/versions`, 'POST', { name });
                }}
              >
                Сохранить версию
              </button>
            ) : null}
            {panelError && (
              <p role="alert">
                Не удалось загрузить данные. Возможно, у вас недостаточно прав.
              </p>
            )}
            {versionPreview && (
              <div className="versionpreview">
                <button onClick={() => setVersionPreview('')}>
                  Закрыть просмотр
                </button>
                <h3>Содержимое версии</h3>
                <p>{versionPreview}</p>
              </div>
            )}
            {items.map((i) => (
              <div className="panelitem" key={i.id}>
                <strong>
                  {i.name ||
                    i.action ||
                    i.author?.name ||
                    i.user?.name ||
                    'Участник'}
                </strong>
                <p>{i.content || i.role}</p>
                {i.anchor && (
                  <button
                    onClick={() => {
                      try {
                        const anchor = JSON.parse(i.anchor!) as {
                          position: ReturnType<typeof Y.relativePositionToJSON>;
                          text: string;
                        };
                        const absolute =
                          Y.createAbsolutePositionFromRelativePosition(
                            Y.createRelativePositionFromJSON(anchor.position),
                            ydoc,
                          );
                        if (!absolute || !editor) throw new Error();
                        let offset = 0;
                        for (
                          let n = 0;
                          n <
                          Math.min(absolute.index, editor.state.doc.childCount);
                          n++
                        )
                          offset += editor.state.doc.child(n).nodeSize;
                        const block = editor.state.doc.child(
                          Math.min(
                            absolute.index,
                            editor.state.doc.childCount - 1,
                          ),
                        );
                        const index = Math.max(
                          0,
                          block.textContent.indexOf(anchor.text),
                        );
                        const from = Math.min(
                          offset + 1 + index,
                          editor.state.doc.content.size,
                        );
                        editor
                          .chain()
                          .focus()
                          .setTextSelection({
                            from,
                            to: Math.min(
                              from + anchor.text.length,
                              offset + block.nodeSize - 1,
                            ),
                          })
                          .run();
                      } catch {
                        toast.info('Фрагмент изменён или удалён');
                      }
                    }}
                  >
                    Показать фрагмент
                  </button>
                )}
                <small>
                  {i.createdAt && new Date(i.createdAt).toLocaleString('ru-RU')}
                </small>
                {panel === 'versions' && (
                  <>
                    <button
                      onClick={() =>
                        setVersionPreview(i.preview || 'Пустая версия')
                      }
                    >
                      Посмотреть
                    </button>
                    <button
                      onClick={() =>
                        confirm('Восстановить эту версию?') &&
                        void action(`${base}/versions/${i.id}/restore`)
                      }
                    >
                      Восстановить
                    </button>
                  </>
                )}
                {panel === 'comments' && (
                  <>
                    <button
                      onClick={() =>
                        void action(`${base}/comments/${i.id}`, 'PATCH', {
                          resolved: !i.resolved,
                        })
                      }
                    >
                      {i.resolved ? 'Открыть обсуждение' : 'Решено'}
                    </button>
                    <button
                      onClick={() => {
                        const content = prompt('Ответ');
                        if (content)
                          void action(`${base}/comments`, 'POST', {
                            content,
                            parentId: i.id,
                          });
                      }}
                    >
                      Ответить
                    </button>
                    <button
                      onClick={() => {
                        const content = prompt(
                          'Редактировать комментарий',
                          i.content,
                        );
                        if (content)
                          void action(`${base}/comments/${i.id}`, 'PATCH', {
                            content,
                          });
                      }}
                    >
                      Изменить
                    </button>
                    <button
                      onClick={() =>
                        confirm('Удалить комментарий?') &&
                        void action(`${base}/comments/${i.id}`, 'DELETE')
                      }
                    >
                      Удалить
                    </button>
                  </>
                )}
                {panel === 'share' && i.role !== 'OWNER' && (
                  <>
                    <select
                      aria-label="Роль участника"
                      defaultValue={i.role}
                      onChange={(e) =>
                        void action(
                          `${base}/members/${i.userId || i.id}`,
                          'PATCH',
                          { role: e.target.value },
                        )
                      }
                    >
                      <option>EDITOR</option>
                      <option>COMMENTER</option>
                      <option>VIEWER</option>
                    </select>
                    <button
                      onClick={() =>
                        void action(
                          `${base}/members/${i.userId || i.id}`,
                          'DELETE',
                        )
                      }
                    >
                      Отозвать доступ
                    </button>
                  </>
                )}
              </div>
            ))}
          </PanelShell>
        )}
      </div>
      <footer className="editorfooter">
        <span>
          {countWords(editor?.getText() || '')} слов •{' '}
          {editor?.getText().length || 0} символов
        </span>
        <span>
          {writable ? 'Режим редактирования' : 'Только чтение'} •{' '}
          {connected ? 'В сети' : 'Нет соединения'}
        </span>
      </footer>
    </div>
  );
}
