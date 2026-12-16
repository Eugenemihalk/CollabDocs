# Тестирование

Unit: `npm run test:unit`. Integration: `npm run test:integration`. Browser: `npm run test:e2e`. Сборка: `npm run build`. Типы, lint и форматирование проверяются отдельными командами из README.

[app.spec.ts](../e2e/app.spec.ts) проверяет регистрацию через настоящий UI, защиту рабочего пространства и мобильный переход с landing на регистрацию. [playwright.config.ts](../playwright.config.ts) запускает dev сервер и сохраняет trace при ошибке. Установите Chromium командой `npx playwright install chromium`.

Для ручной проверки двух пользователей используйте разные профили, а не две вкладки с общей cookie. Проверьте одновременный ввод, перезагрузку, отзыв доступа, восстановление версии и запрет изменений для VIEWER. Сохранность проверяется перезапуском server и повторным открытием документа; PostgreSQL volume нельзя удалять.

Результаты команд фиксируются в финальном отчёте. Наличие файла теста само по себе не подтверждает прохождение. Проверки чистого production Docker-развёртывания и визуального качества должны оцениваться отдельно от компиляции.

Дополнительно browser suite проверяет сохранение комментария после reload, создание и восстановление именованной версии, удаление и восстановление документа через API в изолированном браузерном контексте. В realtime тесте сохранение проверяется повторными GET до появления нужного preview, затем создаётся снимок.

## Фактическая браузерная проверка 15 декабря 2026

Финальный полный Playwright suite: **8/8 пройдено**, 14,8сек (3workers). Совместное редактирование проверено в двух независимых browser contexts, включая одновременный ввод, перезагрузку с сохранением текста, смену EDITOR на VIEWER и отзыв доступа. Восьмой сценарий проверяет реальное письмо Mailpit, сброс пароля, вход новым паролем и отказ при повторном использовании reset token. Для сравнения текста исключены визуальные awareness-метки имён участников — они закономерно различаются у авторов.

Визуальная проверка: landing, регистрация, dashboard и редактор при ширинах360/390/768/1440, всего16 скриншотов в `artifacts/`. Горизонтального overflow и JavaScript pageerror не обнаружено. Просмотрены desktop landing/dashboard и mobile register/editor. Мобильная панель форматирования занимает значительную часть экрана, но документ доступен. Использован существующий локальный Chromium1255 через `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Итоговые дополнительные проверки

После обновления зависимостей: frontend19unit (формы,APIrefresh,helpers,WebGL lifecycle,theme persistence,public landing), server5unit, shared3unit. Integration18/18. Полный E2E8/8 при3workers14.8сек, включая Mailpit recovery. Предыдущие сбои при параллельной генерации Prisma и рестарте dev сервера устранены запуском стабильной сборки; watcher исключает node_modules. После полного перезапуска у23документов совпали бинарныеSHA256,preview,generation. Чистые Docker images собраны, default Compose healthy; Docker smoke совместного редактирования и восстановления пароля2/2. Обновлённая главная проверена в обеих темах наdesktop/mobile390; ошибокJS и overflowнет. npmrunsetup прошёл полностью; npm audit total0.

## Финальная Docker-проверка

Первичная чистая сборка `docker compose build` завершилась успешно: npm ci из lockfile, Prisma Client6.19.3, TypeScript backend и Vite frontend. После устранения повторной установки зависимостей client Dockerfile использует серверный build context `server_image` через Compose `additional_contexts`.

Команда `npm run start` реально выполнена с успешным exit0; повторная сборка использовала кеш. В основном проекте `collabdocs` работают PostgreSQL, Mailpit, backend4000/Hocuspocus1234 и Nginx/frontend8081. Существующий volume PostgreSQL сохранён. Затем весь E2E набор направлен на **http://localhost:8081**: **8/8 PASS, 12,3сек, 3workers**, включая совместный ввод, read-only после смены роли, отзыв доступа, версии, комментарии, корзину и Mailpit recovery.

Финальный landing с анимированными WebGL волнами проверен в production Docker: canvas присутствует, переключатель светлой/тёмной темы работает, выбор переживает reload, overflowfalse, pageerror[]. Скриншоты `artifacts/docker-wave-light.png` и `artifacts/docker-wave-dark.png` просмотрены.

## Cloud deployment container

Самостоятельный `infrastructure/cloud.Dockerfile` успешно собран с актуальными passkeys. Единственный публичный порт10000 обслуживает React/Express/Socket.IO/Hocuspocus через Nginx. На локальном8082 и отдельной БД `collabdocs_cloud_smoke` полный E2E набор прошёл **10/10 за1,1минуты** с реальными WebSocket и WebAuthn CDP. Cloud config: **7/7 PASS**, включая строгий HTTPS и явное исключение только для локального smoke.

Первый неразделённый прогон выявил429 при превышении40 auth запросов/минуту тестами с одного IP; production лимит сохранён, harness теперь ждёт реальную квоту перед зависимым passkeys project. Отдельный output `artifacts/cloud-e2e-results` исключает гонку с параллельной проверкой8081.

После graceful stop/recreate сохранился fingerprint11 документов; health200. Тест redaction подтвердил отсутствие query/invitation secret marker в access logs. Smoke-контейнер после проверки остановлен. Реальные Supabase SSL/RLS/pooling и Render публикация не проверены без подключённых аккаунтов; подробности в [DEPLOYMENT.md](DEPLOYMENT.md).
