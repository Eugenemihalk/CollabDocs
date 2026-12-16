# Архитектура

Приложение — модульный монолит с отдельным React-клиентом. REST обслуживает метаданные и бизнес-операции; двоичное состояние текста передаётся по Hocuspocus. PostgreSQL хранит все постоянные данные, включая Yjs update в BYTEA. Содержимое редактора не дублируется в Redux.

```mermaid
flowchart LR
 React -->|REST JWT| Express
 React -->|Yjs updates| Hocuspocus
 React -->|уведомления| SocketIO
 Express --> Prisma
 Hocuspocus --> Prisma
 Prisma --> PostgreSQL
 Express --> Mailpit
```

Авторизацию и проверку доступа выполняет сервер. Роли OWNER, EDITOR, COMMENTER, VIEWER задают права чтения, редактирования, обсуждения и управления. Таблица членства хранит права в конкретном документе. Нельзя полагаться на скрытые кнопки интерфейса.

```mermaid
sequenceDiagram
 participant C as React
 participant A as Express
 participant DB as PostgreSQL
 C->>A: POST auth/login (email,password)
 A->>DB: Найти пользователя
 A->>A: Argon2id verify
 A->>DB: Записать хеш refresh token
 A-->>C: Access JWT + HttpOnly cookie
 C->>A: Bearer JWT
 A->>A: Проверить подпись и срок
```

```mermaid
sequenceDiagram
 participant A as Редактор А
 participant H as Hocuspocus
 participant B as Редактор Б
 participant DB as PostgreSQL
 A->>H: JWT + имя документа
 H->>DB: Проверить членство, загрузить state
 A->>H: Yjs update
 H->>B: Yjs update
 B->>B: CRDT merge
 H->>DB: Сохранить бинарное состояние
```

При восстановлении версии сервер проверяет права, заменяет сохранённый state и меняет generation. Новое поколение отделяет восстановленное состояние от старого CRDT-документа. Старые соединения закрываются; клиенты должны загрузить новое поколение.

```mermaid
sequenceDiagram
 participant C as Владелец
 participant A as Сервер
 participant DB as PostgreSQL
 C->>A: POST versions/:id/restore
 A->>A: Проверить OWNER
 A->>DB: Загрузить версию
 A->>DB: Обновить state и generation
 A-->>C: Новые метаданные
```
