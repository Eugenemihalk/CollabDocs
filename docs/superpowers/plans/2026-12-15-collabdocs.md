# План реализации

1. Инфраструктура: root package.json, workspaces, PostgreSQL и Mailpit Compose, конфигурация TypeScript и проверок.
2. Backend: Prisma модели и миграция, auth/session rotation, централизованные роли и Zod validation; CRUD documents/folders, comments/versions/members/notifications. Интеграционные тесты через реальную PostgreSQL.
3. Frontend: дизайн-токены, навигация, RTK Query/auth, dashboard и формы; совместный редактор TipTap/Yjs и панели.
4. Realtime: Hocuspocus hooks authentication/load/store, BYTEA; Socket.IO события и отзыв прав.
5. Проверки: unit, integration, Playwright двух пользователей, typecheck lint format build; устранить ошибки.
6. Документация: реальные пути и контракты, инструкции запуска, defense и ограничения; финальный запуск.

Каждый владелец модуля пишет тесты до соответствующей логики. Сначала API-контракт согласуется между frontend/backend. Интеграция проверяется координатором на установленных зависимостях. Задачи и результаты отражаются в TASKS.md.
