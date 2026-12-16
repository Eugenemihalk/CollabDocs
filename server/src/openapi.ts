const string = { type: 'string' };
const uuid = { type: 'string', format: 'uuid' };
const role = { type: 'string', enum: ['EDITOR', 'COMMENTER', 'VIEWER'] };
const document = {
  title: { type: 'string', minLength: 1, maxLength: 200 },
  folderId: { ...uuid, nullable: true },
};
const folder = {
  name: { type: 'string', minLength: 1, maxLength: 100 },
  parentId: { ...uuid, nullable: true },
  color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
};
const comment = {
  content: { type: 'string', minLength: 1, maxLength: 10000 },
  parentId: { ...uuid, nullable: true },
  anchor: {
    type: 'string',
    nullable: true,
    description: 'JSON encoded Yjs RelativePosition start/end',
  },
};
type Entry = [string, string, string, Record<string, unknown>?, string[]?];
const webauthnResponse = {
  type: 'object',
  description:
    'JSON credential returned by @simplewebauthn/browser; binary fields encoded base64url',
  required: ['id', 'rawId', 'type', 'response', 'clientExtensionResults'],
  properties: {
    id: string,
    rawId: string,
    type: { type: 'string', enum: ['public-key'] },
    response: { type: 'object' },
    clientExtensionResults: { type: 'object' },
  },
};
const routes: Entry[] = [
  [
    'post',
    '/auth/passkeys/options',
    'Начало входа по discoverable passkey без email; challenge cookie HttpOnly 5 минут',
  ],
  [
    'post',
    '/auth/passkeys/verify',
    'Проверка одноразового challenge, RP, origin, UV и подписи; выдача JWT и refresh cookie',
    { response: webauthnResponse },
    ['response'],
  ],
  [
    'get',
    '/users/me/passkeys',
    'Метаданные собственных ключей: id,name,deviceType,backedUp,createdAt,lastUsedAt; без publicKey и счётчика',
  ],
  [
    'post',
    '/users/me/passkeys/options',
    'Добавление ключа только после входа. Resident key и UV required. challenge cookie 5 минут',
  ],
  [
    'post',
    '/users/me/passkeys/verify',
    'Проверка аттестации и сохранение ключа; HttpOnly challenge cookie обязателен',
    {
      response: webauthnResponse,
      name: { type: 'string', minLength: 1, maxLength: 80 },
    },
    ['response'],
  ],
  [
    'patch',
    '/users/me/passkeys/{id}',
    'Переименовать собственный ключ',
    { name: { type: 'string', minLength: 1, maxLength: 80 } },
    ['name'],
  ],
  [
    'delete',
    '/users/me/passkeys/{id}',
    'Отозвать собственный ключ доступа;404 для чужого/несуществующего',
  ],

  ['get', '/health', 'Проверка PostgreSQL и сервера'],
  [
    'post',
    '/auth/register',
    'Регистрация',
    {
      name: { type: 'string', minLength: 2 },
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8 },
    },
    ['name', 'email', 'password'],
  ],
  [
    'post',
    '/auth/login',
    'Авторизация',
    { email: { type: 'string', format: 'email' }, password: string },
    ['email', 'password'],
  ],
  ['post', '/auth/refresh', 'Ротация Refresh Token из HttpOnly cookie'],
  ['post', '/auth/logout', 'Выход из текущей сессии'],
  ['post', '/auth/logout-all', 'Завершение всех сессий'],
  [
    'post',
    '/auth/forgot-password',
    'Отправка письма восстановления',
    { email: { type: 'string', format: 'email' } },
    ['email'],
  ],
  [
    'post',
    '/auth/reset-password',
    'Однократная установка нового пароля',
    { token: string, password: { type: 'string', minLength: 8 } },
    ['token', 'password'],
  ],
  ['get', '/users/me', 'Текущий пользователь'],
  [
    'patch',
    '/users/me',
    'Изменение профиля',
    {
      name: string,
      theme: { type: 'string', enum: ['light', 'dark', 'system'] },
    },
  ],
  [
    'post',
    '/users/me/password',
    'Изменение пароля и завершение refresh сессий',
    { currentPassword: string, password: { type: 'string', minLength: 8 } },
    ['currentPassword', 'password'],
  ],
  ['get', '/documents', 'Документы с учётом прав доступа, поиска и фильтров'],
  ['post', '/documents', 'Создание документа', document],
  [
    'get',
    '/documents/{id}',
    'Открытие документа. OWNER EDITOR COMMENTER VIEWER',
  ],
  [
    'patch',
    '/documents/{id}',
    'Переименование. OWNER EDITOR. Перемещение только OWNER',
    document,
  ],
  ['delete', '/documents/{id}', 'Перемещение в корзину. OWNER'],
  ['post', '/documents/{id}/restore', 'Восстановление из корзины. OWNER'],
  [
    'delete',
    '/documents/{id}/permanent',
    'Окончательное удаление из корзины. OWNER',
  ],
  ['post', '/documents/{id}/duplicate', 'Копирование доступного документа'],
  ['post', '/documents/{id}/favorite', 'Переключение избранного'],
  ['get', '/folders', 'Личные папки'],
  ['post', '/folders', 'Создание папки', folder, ['name']],
  [
    'patch',
    '/folders/{id}',
    'Изменение папки; циклы запрещены',
    { ...folder, deletedAt: { type: 'null' } },
  ],
  [
    'delete',
    '/folders/{id}',
    'Soft delete папки; документы и дочерние папки переходят в корень',
  ],
  ['get', '/documents/{id}/members', 'Участники документа'],
  [
    'post',
    '/documents/{id}/members',
    'Добавление зарегистрированного пользователя. OWNER',
    { email: { type: 'string', format: 'email' }, role },
    ['email', 'role'],
  ],
  [
    'patch',
    '/documents/{id}/members/{userId}',
    'Изменение роли. OWNER',
    { role },
    ['role'],
  ],
  [
    'delete',
    '/documents/{id}/members/{userId}',
    'Отзыв доступа OWNER либо самостоятельный выход',
  ],
  [
    'get',
    '/documents/{id}/invitations',
    'Активные приглашения без токенов. OWNER',
  ],
  [
    'post',
    '/documents/{id}/invitations',
    'Создание приглашения. OWNER',
    {
      email: { type: 'string', format: 'email' },
      role,
      expiresInDays: { type: 'integer', minimum: 1, maximum: 30, default: 7 },
    },
    ['role'],
  ],
  [
    'delete',
    '/documents/{id}/invitations/{invitationId}',
    'Отзыв приглашения. OWNER',
  ],
  [
    'post',
    '/invitations/{token}/accept',
    'Принятие действующего приглашения; email проверяется',
  ],
  ['get', '/documents/{id}/comments', 'Обсуждения документа'],
  [
    'post',
    '/documents/{id}/comments',
    'Добавить комментарий. OWNER EDITOR COMMENTER',
    comment,
    ['content'],
  ],
  [
    'patch',
    '/documents/{id}/comments/{commentId}',
    'Собственный текст либо изменение resolved. OWNER EDITOR COMMENTER',
    { content: string, resolved: { type: 'boolean' } },
  ],
  [
    'delete',
    '/documents/{id}/comments/{commentId}',
    'Удаление собственного комментария',
  ],
  ['get', '/documents/{id}/versions', 'История. OWNER EDITOR'],
  [
    'post',
    '/documents/{id}/versions',
    'Создание именованной версии. OWNER EDITOR',
    { name: { type: 'string', minLength: 1, maxLength: 100 } },
    ['name'],
  ],
  [
    'get',
    '/documents/{id}/versions/{versionId}',
    'Версия со state base64. OWNER EDITOR',
  ],
  [
    'post',
    '/documents/{id}/versions/{versionId}/restore',
    'Сохранение текущего состояния, восстановление и смена поколения. OWNER',
  ],
  [
    'get',
    '/documents/{id}/activity',
    'Последние 100 действий с доступным документом',
  ],
  ['get', '/notifications', 'Последние 100 личных уведомлений'],
  [
    'patch',
    '/notifications/{id}/read',
    'Отметить своё уведомление прочитанным',
  ],
  [
    'post',
    '/notifications/read-all',
    'Отметить все свои уведомления прочитанными',
  ],
  ['post', '/files', 'Изображение multipart/form-data поле file, максимум5МБ'],
  ['get', '/files/{id}', 'Получение своего изображения'],
];
const responseSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean', enum: [true] },
    data: { description: 'Результат операции' },
  },
};
const errorSchema = {
  type: 'object',
  properties: {
    success: { type: 'boolean', enum: [false] },
    error: { type: 'object', properties: { code: string, message: string } },
  },
};
const paths: Record<string, Record<string, unknown>> = {};
for (const [method, path, summary, properties, required] of routes) {
  const parameters = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1],
    in: 'path',
    required: true,
    schema: m[1] === 'token' ? string : uuid,
  }));
  if (path === '/documents' && method === 'get')
    for (const name of ['q', 'filter', 'sort', 'folderId', 'offset'])
      parameters.push({ name, in: 'query', required: false, schema: string });
  const publicRoute =
    (path.startsWith('/auth/') && path !== '/auth/logout-all') ||
    path === '/health';
  const body = properties
    ? {
        required: true,
        content: {
          'application/json': {
            schema: { type: 'object', properties, required: required || [] },
          },
        },
      }
    : path === '/files' && method === 'post'
      ? {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: { file: { type: 'string', format: 'binary' } },
              },
            },
          },
        }
      : undefined;
  const responses = Object.fromEntries(
    [200, 201, 400, 401, 403, 404, 409, 422, 429, 500].map((status) => [
      status,
      {
        description:
          status < 300 ? 'Успех' : 'Ошибка валидации, доступа или сервера',
        content: {
          'application/json': {
            schema: status < 300 ? responseSchema : errorSchema,
          },
        },
      },
    ]),
  );
  paths[path] ??= {};
  paths[path][method] = {
    summary,
    security: publicRoute ? [] : [{ bearer: [] }],
    parameters,
    requestBody: body,
    responses,
  };
}
export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'CollabDocs API',
    version: '1.0.0',
    description:
      'Success envelope {success:true,data}. Access JWT expires after15min. Refresh token stored HttpOnly SameSite strict cookie. OWNER manages access. Hocuspocus ws1234 uses document id:generation and access token.',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths,
};
