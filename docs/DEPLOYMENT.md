# Публикация: Supabase PostgreSQL + Render Docker

**Сайт опубликован:** https://collabdocs-eugenemihalk.onrender.com. Render service `srv-dch55vvlot8c73a022m0`, My Workspace, Frankfurt, plan `free`, автопубликация после CI checks. Deploy `dep-dch5645i5m0c73fihl9g` достиг статуса `live` 16 декабря 2026; внешний health endpoint отвечает 200. 16 декабря 2026 подключены Supabase и Render, исходники опубликованы в приватном репозитории https://github.com/Eugenemihalk/CollabDocs (ветка `feat/collabdocs`). В организации CollabDocs создан бесплатный проект `keblwwdxtrtpavxjmzyc` в `eu-central-1`, статус `ACTIVE_HEALTHY`. Создана отдельная роль подключения `collabdocs_app` без superuser/createdb/createrole; секреты сохранены локально в игнорируемом `artifacts/cloud-secrets.json` с правами 0600. Обе Prisma миграции применены через Session pooler; 17 таблиц защищены RLS, grants anon/authenticated/PUBLIC отсутствуют. Отдельная роль приложения успешно читает таблицы после настройки прав. Временное право CREATE на database, необходимое для начального CREATE SCHEMA IF NOT EXISTS, отозвано после миграций.

Render получил доступ к приватному репозиторию после настройки GitHub App. Host Session pooler получен от владельца: `aws-0-eu-central-1.pooler.supabase.com:5432`; соединение Prisma с `sslmode=require` проверено. Пароль postgres от пользователя не использовался. Этот режим требует шифрование, но отдельная проверка CA не выполнена: системное хранилище OpenSSL не доверяет Supabase Root 2021 CA. `pg_stat_ssl` за pooler отражает внутреннее соединение pooler → PostgreSQL и не доказывает TLS внешнего клиента.

На внешнем HTTPS origin прошли 9 браузерных сценариев: регистрация, защита маршрутов, мобильная главная, комментарии, версии, корзина, WebSocket совместное редактирование/отзыв роли, WebAuthn lifecycle и отмена системного подтверждения. Первый общий вызов Playwright неожиданно включил Mailpit-сценарий через dependencies, хотя CLI содержал grep-invert; он завершился ошибкой из-за отсутствующего SMTP, поэтому Passkey проверен отдельным успешным запуском `--project=passkeys --no-deps`. Проверку внешней почты успешной не считаем.

**Оставшиеся ограничения:** внешний SMTP не настроен, восстановление пароля через email в облаке пока не работает. Файлы/аватары используют временную файловую систему Render и не гарантируют сохранность при перезапуске; для постоянного хранения требуется отдельная интеграция. Документы, пользователи, комментарии, версии и Passkey хранятся в Supabase PostgreSQL. Supabase security advisor сообщил только ожидаемые INFO о RLS без policies: браузерный доступ намеренно закрыт. Data API в Dashboard отдельно не выключался, но grants публичным ролям отозваны на всех таблицах приложения.

## Почему два сервиса

Supabase размещает PostgreSQL, а Express/Hocuspocus запускаются постоянным процессом на Docker Web Service. Edge Functions поддерживают WebSocket, но ограничены временем жизни worker:150секунд на Free и400секунд на платных планах. Поэтому перенос существующего Node-сервера в функцию не обеспечит его текущий жизненный цикл. [Лимиты Edge Functions](https://supabase.com/docs/guides/functions/limits), [WebSocket Functions](https://supabase.com/docs/guides/functions/websockets).

Render Web Service принимает публичные WebSocket соединения. Free-сервис засыпает после15минут без входящего HTTP/WS-трафика и просыпается при новом запросе; рассчитывать на бесплатный always-on нельзя. Supabase Free также может приостановить проект после недели низкой активности. Автоматические искусственные keepalive не являются гарантией доступности. [Render Free](https://render.com/docs/free), [Render WebSockets](https://render.com/docs/websocket), [Supabase pausing](https://supabase.com/docs/guides/platform/free-project-pausing).

## Архитектура одного публичного порта

[cloud.Dockerfile](../infrastructure/cloud.Dockerfile) собирает backend и frontend из lockfile. [entrypoint.mjs](../infrastructure/cloud/entrypoint.mjs) применяет миграции, запускает Node с внутренним PORT4000/Hocuspocus1234 и Nginx на публичном `$PORT` (по умолчанию10000). Nginx обслуживает React, проксирует `/api`, `/socket.io` и `/collaboration`. Внешние клиенты используют один HTTPS/WSS origin. Дополнительные публичные4000/1234 не нужны. При завершении контейнера supervisor передаёт SIGTERM backend и SIGQUIT Nginx; аварийное завершение дочернего процесса завершает контейнер.

[render.yaml](../render.yaml) задаёт один бесплатный Docker Web Service, health `/api/v1/health`, случайный JWT_SECRET и обязательные секреты как `sync:false`. Автопубликация настроена после успешных GitHub Actions checks; см. [CI/CD](CI_CD.md). Миграции не создают demo-аккаунты и не копируют локальные пользовательские данные автоматически.

## Подключение Supabase

Для постоянного контейнера используйте direct connection на5432, если runtime поддерживает IPv6; иначе Session pooler5432 поддерживает IPv4. Адрес/пользователя следует брать из Connect в конкретном проекте, а не угадывать по региону. Для этого приложения session pooler подходит и runtime, и Prisma migrations, поэтому DIRECT_URL необязателен. [Подключения Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [Prisma guide](https://supabase.com/docs/guides/database/prisma).

Если выбран Transaction pooler6543, DATABASE_URL должен включать `pgbouncer=true`, а DIRECT_URL указывать session/direct5432 для CLI. Supervisor передаёт DIRECT_URL только процессу миграций, оставляя runtime DATABASE_URL. Пароль внутри URL нужно percent-encode. Начните с небольшого Prisma `connection_limit`, например5; connection budget зависит от выделенного проекта.

Пример без действующих данных:

```dotenv
DATABASE_URL=postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres?sslmode=require&connection_limit=5
# Необязательно при session pooler; нужно при transaction pooling:
# DIRECT_URL=postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres?sslmode=require
CLIENT_URL=https://YOUR-SERVICE.onrender.com
NODE_ENV=production
PORT=10000
TRUST_PROXY=2
```

Требуйте TLS на соединении и включите SSL enforcement проекта. `sslmode=require` требует шифрование, но сам по себе не доказывает проверку имени/CA; для строгой проверки используйте CA из Dashboard и параметры, поддерживаемые текущим Prisma PostgreSQL connector. Не отключайте проверку сертификата глобально через NODE_TLS_REJECT_UNAUTHORIZED. [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement).

## Закрытие обходного доступа к таблицам

Авторизация приложения собственная JWT/Argon2; браузер обращается только к Express. Supabase anon/publishable/service-role keys frontend не нужны. DATABASE_URL и JWT_SECRET запрещено помещать в VITE-переменные.

Создавайте отдельный новый Supabase проект для CollabDocs. Если Data API не используется, выключите его: Dashboard → Data API integration → Enable Data API off. Иначе публичные таблицы с доступными grants могут оказаться доступны в обход Express. Prisma migrations создают таблицы SQL, поэтому нельзя рассчитывать на автоматическое RLS из Table Editor. [Securing API](https://supabase.com/docs/guides/api/securing-your-api).

После миграций примените [protect-app-tables.sql](../infrastructure/supabase/protect-app-tables.sql): он включает RLS и отзывает grants anon/authenticated/PUBLIC только на перечисленных таблицах приложения. Политики для браузерного доступа не добавляются. Backend подключается привилегированной DB ролью, которая имеет доступ независимо от этих frontend ролей; вся пользовательская проверка остаётся в `permission`. Не выполняйте этот SQL в чужом существующем проекте без проверки его назначения. Проверка: Data API не должен отдавать User/Session/Document по publishable key, а Express должен продолжать работать с JWT.

## SMTP и загружаемые файлы

Mailpit — только локальный инструмент; публиковать его в интернете не требуется. Render Free блокирует исходящие SMTP25/465/587. Для восстановления пароля нужен настроенный внешний SMTP на разрешённом порту (например2525, если провайдер его поддерживает), параметры аутентификации и реальный адрес отправителя. Без них email recovery нельзя объявлять работающим в облаке. [Render ограничения](https://render.com/docs/free).

Render Free filesystem временный: локальные uploads теряются при redeploy/restart. Для долговечных аватаров/вложений нужен Supabase Storage либо хранение небольших проверенных файлов в PostgreSQL. До такого изменения нельзя обещать сохранность файлов в бесплатном cloud runtime. Документы/Yjs/версии хранятся в PostgreSQL; это отдельный путь от файловой системы контейнера.

## Passkeys и HTTPS

CLIENT_URL должен быть точным HTTPS origin без пути/завершающего слеша. WebAuthn RP_ID — hostname опубликованного сайта, ORIGIN — полный HTTPS origin; wildcard не подходит. Ключи, зарегистрированные на localhost, не действуют на новом домене: пользователи добавляют passkeys заново после обычного входа. За reverse proxy сервер должен доверять ровно ожидаемому числу hops, чтобы корректно учитывать TLS и ограничивать IP запросы.

## Что требуется для реальной публикации

1. Подключённые аккаунты Supabase и Render, доступ к выбранной организации и бесплатному проекту.
2. Репозиторий с исходниками, доступный Render, либо авторизованный image registry.
3. Реальные connection strings проекта и согласованный публичный hostname; секреты передаются через provider secret store.
4. Решение по постоянному хранению файлов и SMTP для полного набора функций.
5. После создания сервиса — миграции, закрытие Data API, health, регистрация, два browser contexts с одновременным вводом, refresh/recovery и проверка данных после redeploy.

Supabase проект и Render service созданы, сайт опубликован. Платные планы и существующие проекты не изменялись.

## Локальные проверки deployment-конфигурации

```bash
node --test scripts/cloud-config.test.mjs
node --check infrastructure/cloud/entrypoint.mjs
docker build -f infrastructure/cloud.Dockerfile -t collabdocs-cloud .
```

Конфигурационные тесты проверяют обязательные секреты, HTTPS origin, допустимый публичный порт и отдельный URL миграций. Они не подтверждают облачное соединение с Supabase без реальных реквизитов и аккаунта.

## Проверка готовности cloud-образа

15декабря2026 самостоятельный `docker build -t collabdocs-cloud -f infrastructure/cloud.Dockerfile .` успешно выполнен: чистый lockfile/npm ci слой повторно использован из проверенного Docker cache, Prisma Client сгенерирован, backend и frontend собраны, Nginx установлен в конечный образ. Контейнер `collabdocs-cloud-smoke` запущен на **http://localhost:8082**, с единственным публичным портом10000 и отдельной локальной БД `collabdocs_cloud_smoke`. Свежие миграции, включая passkeys, применились. Основное приложение8081 и его данные не изменялись.

Семь конфигурационных тестов проходят. Они дополнительно подтверждают, что `CLOUD_LOCAL_SMOKE=1` разрешает HTTP только для localhost/127.0.0.1; внешний HTTP запрещён даже с этим флагом. В реальном Render этот локальный флаг не задаётся.

Это проверка контейнерной архитектуры, а не публикация: внешнее соединение с Supabase и реальная HTTPS origin/RP_ID ещё требуют подключённых аккаунтов. Также нужен доступный Render исходный репозиторий; локальный GitHub token оказался недействительным, поэтому загрузка исходников пока не подтверждена. Подключение только Supabase не создаст Node/WebSocket runtime.

Финальный cloud E2E прогон: **10/10 PASS за1,1минуты**, один вызов `npm run test:e2e -- --output=artifacts/cloud-e2e-results --reporter=list` с E2E_URL8082. Включены реальные WebSocket изменения двух участников, Socket.IO события отзыва прав, версии/комментарии/корзина/email recovery и WebAuthn CDP регистрация/вход/защита от replay/clone/отзыв/отмена. Production rate limit не ослаблялся: зависимый passkeys project дождался обновления квоты.

После graceful stop и пересоздания контейнера из финального образа все11 тестовых документов сохранили идентичный fingerprint состояния/preview/generation; health снова200. Nginx access logs исключают query strings/Referer и скрывают секретные части invitation paths: проверка маркером подтвердила отсутствие его в логах. После проверки smoke-контейнер остановлен, основной8081 продолжает работать; cloud image и отдельная тестовая БД оставлены.

**Обновление после публикации:** Session pooler, Prisma migration deploy, права отдельной DB роли после защитного SQL, HTTPS Render и WebSocket/WebAuthn проверены реально. Не проверены строгий CA handshake, отключение Data API в Dashboard, RLS через publishable key, внешний SMTP и долговечное cloud-хранилище файлов. Render Blueprint поля сверены с [официальной спецификацией](https://render.com/docs/blueprint-spec).
