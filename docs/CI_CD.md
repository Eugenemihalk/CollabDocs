# Автоматические проверки и публикация

После `git push` в ветку `feat/collabdocs` GitHub Actions проверяет форматирование, ESLint, TypeScript, unit-тесты, миграции и API на отдельной PostgreSQL 16, production build и браузерные сценарии Chromium/WebAuthn. Mailpit работает только внутри тестового окружения. Supabase и пользовательские данные сайта в CI не используются.

Render использует режим **After CI Checks Pass** (`autoDeployTrigger: checksPass`). Если хотя бы одна проверка завершилась ошибкой, новая версия приложения автоматически не публикуется. После успешных проверок Render собирает Docker-образ и переключает трафик только после успешного health check. Существующий cloud entrypoint применяет Prisma migrations перед запуском. Миграции не откатываются автоматически вместе с кодом.

```bash
git add client/src/pages/Landing.tsx
git commit -m "Обновить главную страницу"
git push origin feat/collabdocs
```

Один локальный `git commit` не отправляет изменения в GitHub; нужен `git push`. Другие ветки и pull requests проходят проверки, публикация сайта привязана к `feat/collabdocs`.

- Проверки: https://github.com/Eugenemihalk/CollabDocs/actions
- Развёртывания: https://dashboard.render.com/web/srv-dch55vvlot8c73a022m0
- Сайт: https://collabdocs-eugenemihalk.onrender.com

Файл [render.yaml](../render.yaml) управляет существующим сервисом через Blueprint с режимом adoption. Его имя, регион и runtime соответствуют уже опубликованному сервису. Секреты DATABASE_URL/JWT_SECRET/CLIENT_URL сохраняются в Render; GitHub Actions не получает production credentials. Автоматическая синхронизация инфраструктуры Blueprint выключена: она может запускать deployment независимо от результатов CI. Это не выключает автопубликацию самого сервиса: обычные push проходят через CI checks. Изменения render.yaml применяются отдельно через план Blueprint после проверки, а не обходят CI.

Проверки можно повторить через Re-run jobs в GitHub Actions. Если сломалась сборка или health check Render, текущая работающая версия продолжает обслуживать запросы. Для изменения deployment-ветки нужно согласованно поменять `branch` в render.yaml и ветку Blueprint.
