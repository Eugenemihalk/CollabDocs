Онлайн: **https://collabdocs-eugenemihalk.onrender.com**. Статус и ограничения облачного размещения: [DEPLOYMENT](docs/DEPLOYMENT.md). Автоматическая публикация после push: [CI/CD](docs/CI_CD.md).

# CollabDocs

Платформа совместной работы над документами для курсовой работы №17. React + TypeScript, Express, PostgreSQL, Prisma, TipTap, Yjs и Hocuspocus. Интерфейс и документация на русском.

## Запуск одной командой через Docker

Нужен Docker Compose. Из корня проекта:

```bash
npm run start
```

Скрипт создаёт `.env` со случайным секретом при первом запуске, собирает образы, поднимает PostgreSQL/Mailpit/backend/Nginx, применяет миграции и ждёт готовности сервисов. Откройте **http://localhost:8081**. Порт frontend можно изменить через FRONTEND_PORT. Swagger: http://localhost:8081/api/docs, API: http://localhost:8081/api/v1, Mailpit: http://localhost:8025.

Демонстрационные данные создаются командой `docker compose exec server npm run db:seed -w server`. Сохраните выведенные учётные данные. Для проверки совместной работы войдите владельцем и редактором в двух разных профилях браузера и откройте общий документ.

Данные PostgreSQL и файлы сохраняются в именованных volumes. Не используйте `docker compose down -v`, если нужны данные.

## Остановка и быстрый повторный запуск

```bash
# Остановить контейнеры, сохранив данные и образы
docker compose stop

# Запустить существующие образы без сборки и скачивания зависимостей
docker compose up -d --wait --no-build
```

После изменения исходников используйте `npm run start`: сборка применит кеш для неизменившихся слоёв. Команда `down` без `-v` также сохраняет данные, но удаляет контейнеры. Для обычной остановки не используйте `down -v` (удаляет базу и загруженные файлы), `build --no-cache`, `docker builder prune` или `docker system prune -a` (удаляют либо обходят кеш/образы).

## Разработка без контейнеров приложения

Нужны Node.js20.19+ и Docker Compose для БД/почты:

```bash
npm run setup
npm run dev
```

Setup создаёт `.env`, устанавливает зависимости из lockfile, поднимает PostgreSQL/Mailpit, генерирует Prisma Client, применяет миграции и запускает идемпотентный seed. Повторный запуск сохраняет БД. Frontend: http://localhost:5173, backend: http://localhost:4000/api/v1, Swagger: http://localhost:4000/api/docs, Mailpit: http://localhost:8025. Учётные данные локального seed сохраняются в `.demo-credentials.json`, который исключён из Git.

Не запускайте dev backend одновременно с production на том же порту4000. Уже работающие посторонние проекты не требуется останавливать: frontend по умолчанию использует8081.

## Проверки

```bash
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm run build
```

Integration и E2E требуют запущенную БД и применённые миграции. Не направляйте тесты на ценные пользовательские данные.

## Production

```bash
docker compose up --build -d
```

Frontend доступен на http://localhost:8081. Задайте `CLIENT_URL=http://localhost:8081` для серверной конфигурации. Локальный HTTP предназначен для демонстрации; для внешнего размещения нужен HTTPS и корректные origin/cookie настройки.

Начните изучение с [CODE_GUIDE.md](CODE_GUIDE.md). [Архитектура](ARCHITECTURE.md), [база данных](docs/DATABASE.md), [API](docs/API.md), [realtime](docs/REALTIME.md), [аутентификация](docs/AUTHENTICATION.md), [тестирование](docs/TESTING.md), [защита](docs/DEFENSE.md).

Публикация с Supabase PostgreSQL и Docker runtime: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Подготовлены `render.yaml` и единый cloud Dockerfile; облачные аккаунты и реальные connection strings пока не подключены, публичный сервис не создан.
