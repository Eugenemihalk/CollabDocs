# Карта исходного кода

Начните с серверного запуска и маршрутов, затем откройте клиентские страницы.

| Что реализовано                    | Файл                                                             | Функция/компонент                                        | Механизм                                                                       |
| ---------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Запуск HTTP, Socket.IO, Hocuspocus | [server/src/server.ts](server/src/server.ts)                     | `collaboration, io, shutdown`                            | Подключение БД, авторизация WebSocket, сохранение BYTEA и завершение процессов |
| Приложение и REST                  | [server/src/app.ts](server/src/app.ts)                           | `app, api`                                               | Middleware, Zod, маршруты и error handler                                      |
| PostgreSQL                         | [server/src/core.ts](server/src/core.ts)                         | `db`                                                     | PrismaClient                                                                   |
| Права                              | [server/src/core.ts](server/src/core.ts)                         | `permission, allows`                                     | Загрузка документа и проверка роли                                             |
| Хеширование и JWT                  | [server/src/core.ts](server/src/core.ts)                         | `passwordHash, passwordVerify, accessToken, verifyToken` | Argon2id и подпись JWT                                                         |
| Схема БД                           | [server/prisma/schema.prisma](server/prisma/schema.prisma)       | `User, Document, DocumentVersion`                        | Модели и связи                                                                 |
| Демо                               | [server/prisma/seed.ts](server/prisma/seed.ts)                   | `seed script`                                            | Пользователи и документы                                                       |
| React запуск                       | [client/src/main.tsx](client/src/main.tsx)                       | `ReactDOM.createRoot`                                    | Провайдеры Redux и Router                                                      |
| Маршруты                           | [client/src/app/App.tsx](client/src/app/App.tsx)                 | `App`                                                    | Защищённые страницы и восстановление сессии                                    |
| Вход и регистрация                 | [client/src/pages/Auth.tsx](client/src/pages/Auth.tsx)           | `Auth`                                                   | Формы авторизации                                                              |
| Рабочее пространство               | [client/src/pages/Workspace.tsx](client/src/pages/Workspace.tsx) | `Workspace`                                              | Документы и папки                                                              |
| Профиль                            | [client/src/pages/Settings.tsx](client/src/pages/Settings.tsx)   | `SettingsPage`                                           | Настройки профиля и безопасности                                               |
| API                                | [client/src/shared/api.ts](client/src/shared/api.ts)             | `api, baseQuery, setToken`                               | RTK Query, обновление JWT                                                      |
| Глобальное состояние               | [client/src/app/store.ts](client/src/app/store.ts)               | `store`                                                  | RTK Query reducer и middleware                                                 |
| Редактор                           | [client/src/pages/Editor.tsx](client/src/pages/Editor.tsx)       | `EditorPage, DocumentEditor`                             | TipTap, Y.Doc и Provider, комментарии, версии, доступ                          |
| Дизайн                             | [client/src/app/styles.css](client/src/app/styles.css)           | `CSS selectors`                                          | Темы, адаптивность и компоненты                                                |
| E2E                                | [e2e/app.spec.ts](e2e/app.spec.ts)                               | `test`                                                   | Браузерные сценарии                                                            |
| Миграции                           | [server/prisma/migrations](server/prisma/migrations)             | `migration.sql`                                          | Воспроизводимое создание БД                                                    |

## Цепочки вызовов

### Регистрация

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /auth/register` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → User и Session → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Вход

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /auth/login` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → User и Session → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Создание документа

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /documents` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → Document → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Открытие документа

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `GET /documents/:id` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → Document и DocumentView → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Приглашение

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /documents/:id/invitations` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → DocumentInvitation → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Комментарий

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /documents/:id/comments` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → Comment → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Восстановление версии

Пользователь действует в `Auth`, `Workspace` или `Editor` → `useMutateMutation`/`useGetQuery` в `api.ts` → `POST /documents/:id/versions/:versionId/restore` → middleware Express в `app.ts` → модуль `server/src/modules/*/*.routes.ts` (`registerAuth`, `registerDocuments`, `registerPermissions`, `registerComments`, `registerVersions`) → валидация Zod и проверка JWT/`permission` (для защищённых операций) → Prisma `db` → DocumentVersion и Document → JSON DTO → RTK Query обновляет кеш и компонент. Точное тело запроса и обработчик приведены в соответствующем `*.routes.ts`; отдельные фиктивные controller/repository слои не создаются.

### Редактирование и сохранение

`Editor` → TipTap Collaboration → `Y.Doc` → Hocuspocus Provider → `onAuthenticate` → `onLoadDocument` → обмен CRDT updates между участниками → `onStoreDocument` → `Y.encodeStateAsUpdate` → Prisma Document.state. `preview` строится из текста, а автоматическая версия записывается периодически. Сохранение не является REST-запросом и не проходит через Redux.

## Серверные модули

| Область       | Файл                                                                                                                 | Регистратор             |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| auth          | [server/src/modules/auth/auth.routes.ts](server/src/modules/auth/auth.routes.ts)                                     | `registerAuth`          |
| comments      | [server/src/modules/comments/comments.routes.ts](server/src/modules/comments/comments.routes.ts)                     | `registerComments`      |
| documents     | [server/src/modules/documents/documents.routes.ts](server/src/modules/documents/documents.routes.ts)                 | `registerDocuments`     |
| folders       | [server/src/modules/folders/folders.routes.ts](server/src/modules/folders/folders.routes.ts)                         | `registerFolders`       |
| notifications | [server/src/modules/notifications/notifications.routes.ts](server/src/modules/notifications/notifications.routes.ts) | `registerNotifications` |
| permissions   | [server/src/modules/permissions/permissions.routes.ts](server/src/modules/permissions/permissions.routes.ts)         | `registerPermissions`   |
| storage       | [server/src/modules/storage/storage.routes.ts](server/src/modules/storage/storage.routes.ts)                         | `registerStorage`       |
| users         | [server/src/modules/users/users.routes.ts](server/src/modules/users/users.routes.ts)                                 | `registerUsers`         |
| versions      | [server/src/modules/versions/versions.routes.ts](server/src/modules/versions/versions.routes.ts)                     | `registerVersions`      |

Общие сервисы: [services.ts](server/src/services.ts), функции `mail`, `notify`, `activity`, `emitDocument`, `checkFolder`, `ok`, `uid`.
