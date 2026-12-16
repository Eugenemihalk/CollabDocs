# База данных

PostgreSQL обеспечивает транзакции, внешние ключи, индексы и BYTEA для Yjs. Prisma генерирует типизированный клиент из [schema.prisma](../server/prisma/schema.prisma). Миграции находятся в server/prisma/migrations; применяются `npm run db:migrate`. Новые миграции: `npm exec -w server -- prisma migrate dev --name change` из соответствующего workspace. Не применяйте reset к ценной БД.

## User

| Поле            | Тип и ограничения                          |
| --------------- | ------------------------------------------ |
| `id`            | `String @id @default(uuid()) @db.Uuid`     |
| `email`         | `String @unique`                           |
| `name`          | `String`                                   |
| `passwordHash`  | `String`                                   |
| `avatarUrl`     | `String?`                                  |
| `theme`         | `String @default("system")`                |
| `createdAt`     | `DateTime @default(now()) @db.Timestamptz` |
| `sessions`      | `Session[]`                                |
| `resets`        | `PasswordResetToken[]`                     |
| `documents`     | `Document[]`                               |
| `folders`       | `Folder[]`                                 |
| `members`       | `DocumentMember[]`                         |
| `favorites`     | `DocumentFavorite[]`                       |
| `views`         | `DocumentView[]`                           |
| `comments`      | `Comment[]`                                |
| `notifications` | `Notification[]`                           |

## Session

| Поле        | Тип и ограничения                                                  |
| ----------- | ------------------------------------------------------------------ |
| `id`        | `String @id @default(uuid()) @db.Uuid`                             |
| `tokenHash` | `String @unique`                                                   |
| `userId`    | `String @db.Uuid`                                                  |
| `user`      | `User @relation(fields:[userId],references:[id],onDelete:Cascade)` |
| `expiresAt` | `DateTime @db.Timestamptz`                                         |

## PasswordResetToken

| Поле        | Тип и ограничения                                                  |
| ----------- | ------------------------------------------------------------------ |
| `id`        | `String @id @default(uuid()) @db.Uuid`                             |
| `tokenHash` | `String @unique`                                                   |
| `userId`    | `String @db.Uuid`                                                  |
| `user`      | `User @relation(fields:[userId],references:[id],onDelete:Cascade)` |
| `expiresAt` | `DateTime @db.Timestamptz`                                         |

## Folder

| Поле        | Тип и ограничения                                                   |
| ----------- | ------------------------------------------------------------------- |
| `id`        | `String @id @default(uuid()) @db.Uuid`                              |
| `name`      | `String`                                                            |
| `color`     | `String @default("#6366f1")`                                        |
| `ownerId`   | `String @db.Uuid`                                                   |
| `owner`     | `User @relation(fields:[ownerId],references:[id],onDelete:Cascade)` |
| `parentId`  | `String? @db.Uuid`                                                  |
| `parent`    | `Folder? @relation("tree",fields:[parentId],references:[id])`       |
| `children`  | `Folder[] @relation("tree")`                                        |
| `deletedAt` | `DateTime? @db.Timestamptz`                                         |
| `documents` | `Document[]`                                                        |

## Document

| Поле          | Тип и ограничения                                                       |
| ------------- | ----------------------------------------------------------------------- |
| `id`          | `String @id @default(uuid()) @db.Uuid`                                  |
| `title`       | `String @default("Без названия")`                                       |
| `ownerId`     | `String @db.Uuid`                                                       |
| `owner`       | `User @relation(fields:[ownerId],references:[id],onDelete:Cascade)`     |
| `folderId`    | `String? @db.Uuid`                                                      |
| `folder`      | `Folder? @relation(fields:[folderId],references:[id],onDelete:SetNull)` |
| `state`       | `Bytes?`                                                                |
| `preview`     | `String @default("")`                                                   |
| `generation`  | `Int @default(0)`                                                       |
| `createdAt`   | `DateTime @default(now()) @db.Timestamptz`                              |
| `updatedAt`   | `DateTime @updatedAt @db.Timestamptz`                                   |
| `deletedAt`   | `DateTime? @db.Timestamptz`                                             |
| `members`     | `DocumentMember[]`                                                      |
| `invitations` | `DocumentInvitation[]`                                                  |
| `versions`    | `DocumentVersion[]`                                                     |
| `favorites`   | `DocumentFavorite[]`                                                    |
| `views`       | `DocumentView[]`                                                        |
| `comments`    | `Comment[]`                                                             |
| `activity`    | `ActivityLog[]`                                                         |

## DocumentMember

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `userId`     | `String @db.Uuid`                                                          |
| `user`       | `User @relation(fields:[userId],references:[id],onDelete:Cascade)`         |
| `role`       | `Role`                                                                     |

## DocumentInvitation

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `id`         | `String @id @default(uuid()) @db.Uuid`                                     |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `tokenHash`  | `String @unique`                                                           |
| `email`      | `String?`                                                                  |
| `role`       | `Role`                                                                     |
| `expiresAt`  | `DateTime @db.Timestamptz`                                                 |

## DocumentVersion

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `id`         | `String @id @default(uuid()) @db.Uuid`                                     |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `name`       | `String`                                                                   |
| `authorId`   | `String`                                                                   |
| `state`      | `Bytes`                                                                    |
| `preview`    | `String`                                                                   |
| `createdAt`  | `DateTime @default(now()) @db.Timestamptz`                                 |

## DocumentFavorite

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `userId`     | `String @db.Uuid`                                                          |
| `user`       | `User @relation(fields:[userId],references:[id],onDelete:Cascade)`         |

## DocumentView

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `userId`     | `String @db.Uuid`                                                          |
| `user`       | `User @relation(fields:[userId],references:[id],onDelete:Cascade)`         |
| `openedAt`   | `DateTime @default(now()) @db.Timestamptz`                                 |

## Comment

| Поле         | Тип и ограничения                                                                  |
| ------------ | ---------------------------------------------------------------------------------- |
| `id`         | `String @id @default(uuid()) @db.Uuid`                                             |
| `documentId` | `String @db.Uuid`                                                                  |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)`         |
| `userId`     | `String @db.Uuid`                                                                  |
| `user`       | `User @relation(fields:[userId],references:[id],onDelete:Cascade)`                 |
| `content`    | `String`                                                                           |
| `anchor`     | `String?`                                                                          |
| `parentId`   | `String? @db.Uuid`                                                                 |
| `parent`     | `Comment? @relation("replies",fields:[parentId],references:[id],onDelete:Cascade)` |
| `replies`    | `Comment[] @relation("replies")`                                                   |
| `resolved`   | `Boolean @default(false)`                                                          |
| `createdAt`  | `DateTime @default(now()) @db.Timestamptz`                                         |

## Notification

| Поле         | Тип и ограничения                                                  |
| ------------ | ------------------------------------------------------------------ |
| `id`         | `String @id @default(uuid()) @db.Uuid`                             |
| `userId`     | `String @db.Uuid`                                                  |
| `user`       | `User @relation(fields:[userId],references:[id],onDelete:Cascade)` |
| `documentId` | `String?`                                                          |
| `message`    | `String`                                                           |
| `read`       | `Boolean @default(false)`                                          |
| `createdAt`  | `DateTime @default(now()) @db.Timestamptz`                         |

## ActivityLog

| Поле         | Тип и ограничения                                                          |
| ------------ | -------------------------------------------------------------------------- |
| `id`         | `String @id @default(uuid()) @db.Uuid`                                     |
| `documentId` | `String @db.Uuid`                                                          |
| `document`   | `Document @relation(fields:[documentId],references:[id],onDelete:Cascade)` |
| `userId`     | `String`                                                                   |
| `action`     | `String`                                                                   |
| `createdAt`  | `DateTime @default(now()) @db.Timestamptz`                                 |

## FileAsset

| Поле        | Тип и ограничения                          |
| ----------- | ------------------------------------------ |
| `id`        | `String @id @default(uuid()) @db.Uuid`     |
| `ownerId`   | `String`                                   |
| `path`      | `String`                                   |
| `mimeType`  | `String`                                   |
| `size`      | `Int`                                      |
| `createdAt` | `DateTime @default(now()) @db.Timestamptz` |

`@id` — первичный ключ, `@@id` — составной ключ; `@unique` запрещает дубликаты. `@db.Uuid` хранит UUID, DateTime с Timestamptz — время с часовым поясом. `?` допускает NULL. `onDelete:Cascade` удаляет зависимые строки, SetNull сохраняет строку без связи. Индексы перечислены в таблицах выше. Поле Document.state и DocumentVersion.state хранит бинарный update Yjs, а preview предназначен для поиска и списка.

```mermaid
erDiagram
 User ||--o{ Session : sessions
 User ||--o{ Document : owns
 User ||--o{ Folder : owns
 Document ||--o{ DocumentMember : members
 User ||--o{ DocumentMember : memberships
 Document ||--o{ Comment : comments
 Document ||--o{ DocumentVersion : snapshots
 Document ||--o{ DocumentInvitation : invitations
 Document ||--o{ ActivityLog : actions
 User ||--o{ Notification : notifications
 Folder ||--o{ Document : contains
```
