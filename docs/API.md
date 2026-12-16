# REST API

Базовый путь `/api/v1`. Успех: `{success:true,data:...}`; ошибка: `{success:false,error:{message:...}}`. Защищённые запросы требуют `Authorization: Bearer <JWT>`. Refresh передаёт HttpOnly cookie. 400 — некорректные данные, 401 — требуется вход, 403 — недостаточно прав, 404 — ресурс отсутствует, 409 — конфликт. Полный фактический контракт находится в обработчиках [modules](../server/src/modules), интерактивная документация — `/api/docs`.

| Метод  | Путь                                         | Авторизация                  |
| ------ | -------------------------------------------- | ---------------------------- |
| GET    | `/health`                                    | Публичный                    |
| POST   | `/auth/register`                             | Публичный/refresh cookie     |
| POST   | `/auth/login`                                | Публичный/refresh cookie     |
| POST   | `/auth/refresh`                              | Публичный/refresh cookie     |
| POST   | `/auth/logout`                               | Публичный/refresh cookie     |
| POST   | `/auth/forgot-password`                      | Публичный/refresh cookie     |
| POST   | `/auth/reset-password`                       | Публичный/refresh cookie     |
| GET    | `/users/me`                                  | Bearer JWT и права на ресурс |
| PATCH  | `/users/me`                                  | Bearer JWT и права на ресурс |
| POST   | `/auth/logout-all`                           | Bearer JWT и права на ресурс |
| POST   | `/users/me/password`                         | Bearer JWT и права на ресурс |
| GET    | `/documents`                                 | Bearer JWT и права на ресурс |
| POST   | `/documents`                                 | Bearer JWT и права на ресурс |
| GET    | `/documents/:id`                             | Bearer JWT и права на ресурс |
| PATCH  | `/documents/:id`                             | Bearer JWT и права на ресурс |
| DELETE | `/documents/:id`                             | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/restore`                     | Bearer JWT и права на ресурс |
| DELETE | `/documents/:id/permanent`                   | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/duplicate`                   | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/favorite`                    | Bearer JWT и права на ресурс |
| GET    | `/folders`                                   | Bearer JWT и права на ресурс |
| POST   | `/folders`                                   | Bearer JWT и права на ресурс |
| PATCH  | `/folders/:id`                               | Bearer JWT и права на ресурс |
| DELETE | `/folders/:id`                               | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/members`                     | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/members`                     | Bearer JWT и права на ресурс |
| PATCH  | `/documents/:id/members/:userId`             | Bearer JWT и права на ресурс |
| DELETE | `/documents/:id/members/:userId`             | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/invitations`                 | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/invitations`                 | Bearer JWT и права на ресурс |
| DELETE | `/documents/:id/invitations/:invitationId`   | Bearer JWT и права на ресурс |
| POST   | `/invitations/:token/accept`                 | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/comments`                    | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/comments`                    | Bearer JWT и права на ресурс |
| PATCH  | `/documents/:id/comments/:commentId`         | Bearer JWT и права на ресурс |
| DELETE | `/documents/:id/comments/:commentId`         | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/versions`                    | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/versions`                    | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/versions/:versionId`         | Bearer JWT и права на ресурс |
| POST   | `/documents/:id/versions/:versionId/restore` | Bearer JWT и права на ресурс |
| GET    | `/documents/:id/activity`                    | Bearer JWT и права на ресурс |
| GET    | `/notifications`                             | Bearer JWT и права на ресурс |
| PATCH  | `/notifications/:id/read`                    | Bearer JWT и права на ресурс |
| POST   | `/notifications/read-all`                    | Bearer JWT и права на ресурс |
| POST   | `/files`                                     | Bearer JWT и права на ресурс |
| GET    | `/files/:id`                                 | Bearer JWT и права на ресурс |

Параметр `:id` — UUID ресурса. Документ создаётся JSON `{title,folderId?}`, член добавляется `{email,role}`, комментарий `{content,parentId?,anchor?}`. Список документов поддерживает q, filter, folderId, sort, offset. Для управления членством и удаления документа нужен OWNER; EDITOR изменяет текст, COMMENTER обсуждает, VIEWER читает.

## Авторизация и примеры

Пример регистрации:

```http
POST /api/v1/auth/register
Content-Type: application/json

{"name":"Анна Смирнова","email":"anna@example.com","password":"StudyPassword123!"}
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "<uuid>",
      "name": "Анна Смирнова",
      "email": "anna@example.com",
      "avatarUrl": null,
      "theme": "system"
    },
    "accessToken": "<jwt>"
  }
}
```

Сервер также выставляет HttpOnly cookie. Для большинства запросов требуется заголовок `Authorization: Bearer <jwt>`. Refresh/logout используют cookie вместо Bearer. На frontend запросы выполняются с credentials include. Swagger доступен по `/api/docs`, JSON — `/api/openapi.json`.

## Тела запросов по операциям

Все строки, UUID, длины и enum повторно проверяются Zod. Неизвестные лишние поля не становятся произвольным Prisma data.

| Операция                                       | Тело / параметры                            | Результат data                                    |
| ---------------------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| POST auth/register                             | name2–80, email, password8–128              | user, accessToken; cookie;201                     |
| POST auth/login                                | email, password                             | user, accessToken; cookie                         |
| POST auth/refresh                              | Cookie refreshToken                         | user, accessToken; новая cookie                   |
| POST auth/logout                               | Cookie refreshToken                         | null, очистка cookie                              |
| POST auth/forgot-password                      | email                                       | message без раскрытия существования аккаунта      |
| POST auth/reset-password                       | token, password8–128                        | null;400 для истёкшего/использованного токена     |
| GET users/me                                   | Без тела                                    | Публичный user                                    |
| PATCH users/me                                 | name?, theme? light/dark/system, avatarUrl? | Обновлённый публичный user                        |
| POST users/me/password                         | currentPassword, password                   | null;400 при неверном текущем пароле              |
| POST auth/logout-all                           | Без тела                                    | null; refresh сессии удалены                      |
| GET documents                                  | q?, filter?, folderId?, sort?, offset?      | Массив доступных документов с role/favorite       |
| POST documents                                 | title?, folderId? UUID/null                 | Созданный документ;201                            |
| GET documents/:id                              | UUID пути                                   | Метаданные документа; state через WS              |
| PATCH documents/:id                            | title?, folderId?                           | Обновлённые метаданные                            |
| DELETE documents/:id                           | Без тела                                    | null; soft deletion                               |
| POST documents/:id/restore                     | Без тела                                    | Восстановленный документ                          |
| DELETE documents/:id/permanent                 | Без тела                                    | null;400 если документ не в корзине               |
| POST documents/:id/duplicate                   | Без тела                                    | Новый личный документ;201                         |
| POST documents/:id/favorite                    | Без тела                                    | favorite boolean, переключение                    |
| GET folders                                    | Без тела                                    | Папки текущего владельца                          |
| POST folders                                   | name, parentId?, color? hex                 | Папка;201                                         |
| PATCH folders/:id                              | name?, parentId?, color?, deletedAt? null   | Обновлённая папка;400 для цикла                   |
| DELETE folders/:id                             | Без тела                                    | null; документы/дети перемещаются к корню         |
| GET documents/:id/members                      | Без тела                                    | Публичные пользователи с role/userId              |
| POST documents/:id/members                     | email, role EDITOR/COMMENTER/VIEWER         | Созданное/обновлённое членство                    |
| PATCH documents/:id/members/:userId            | role                                        | Обновлённое членство                              |
| DELETE documents/:id/members/:userId           | Без тела                                    | null; владелец отзывает либо участник выходит сам |
| GET documents/:id/invitations                  | Без тела                                    | Приглашения без исходного token                   |
| POST documents/:id/invitations                 | email?, role, expiresInDays?1–30            | id, token, url; письмо при заданном email         |
| DELETE documents/:id/invitations/:invitationId | Без тела                                    | null; отзыв ссылки                                |
| POST invitations/:token/accept                 | Без тела                                    | documentId;400 для недействительной ссылки        |
| GET documents/:id/comments                     | Без тела                                    | Комментарии с публичным user                      |
| POST documents/:id/comments                    | content1–10000, anchor?, parentId?          | Комментарий;201                                   |
| PATCH documents/:id/comments/:commentId        | content?, resolved? boolean                 | Обновлённый комментарий                           |
| DELETE documents/:id/comments/:commentId       | Без тела                                    | null; удалять может автор                         |
| GET documents/:id/versions                     | Без тела                                    | Список снимков без state                          |
| POST documents/:id/versions                    | name1–100                                   | Снимок;201                                        |
| GET documents/:id/versions/:versionId          | Без тела                                    | Версия, state в Base64                            |
| POST documents/:id/versions/:versionId/restore | Без тела                                    | Новое generation; только OWNER                    |
| GET documents/:id/activity                     | Без тела                                    | Последние100 действий                             |
| GET notifications                              | Без тела                                    | Уведомления текущего пользователя                 |
| PATCH notifications/:id/read                   | Без тела                                    | null; отметка своей записи                        |
| POST notifications/read-all                    | Без тела                                    | null; отметка всех своих записей                  |
| POST files                                     | multipart/form-data поле file               | id,url;201; изображения до5МБ                     |
| GET files/:id                                  | UUID пути                                   | Бинарный файл, не JSON; только владелец           |
| GET health                                     | Без тела, публичный                         | status ok после SELECT1                           |

## Права и ошибки

Каждый маршрут документа сначала вызывает `permission` с действием read/edit/comment/history/manage. OWNER имеет все права; EDITOR редактирует и создаёт снимки, но не восстанавливает версии и не управляет участниками. COMMENTER читает/обсуждает; VIEWER только читает. Знание UUID не заменяет членство. Доступ к soft-deleted документу разрешается только специально предназначенным операциям корзины.

Общий пример ошибки:

```json
{ "success": false, "error": { "code": "403", "message": "Недостаточно прав" } }
```

| Код | Причина                                              | Как обработать                                 |
| --- | ---------------------------------------------------- | ---------------------------------------------- |
| 400 | Неверный UUID, ссылка, цикл папок или бизнес-условие | Исправить запрос/получить новую ссылку         |
| 401 | Нет JWT, неверная подпись или истёкшая сессия        | Refresh один раз, затем вход                   |
| 403 | Нет права на конкретный ресурс/чужой Origin          | Не повторять без изменения прав                |
| 404 | Ресурс отсутствует/удалён                            | Обновить список                                |
| 409 | Уникальное значение уже существует                   | Изменить email/данные                          |
| 422 | Zod validation                                       | Показать ошибку формы, details содержат issues |
| 429 | Rate limit auth                                      | Повторить позже                                |
| 500 | Внутренняя ошибка                                    | Сообщить о сбое без показа stack trace         |

Обычные успешные мутации возвращают200 с data:null, создание —201. Реализация не использует204 там, где возвращает JSON. Multipart и браузерный экспорт PDF отличаются от JSON API: PDF создаёт диалог печати клиента, отдельного REST export endpoint нет.
