# Источники интеграции

Проверены официальные руководства:

- [TipTap Collaboration](https://tiptap.dev/docs/editor/extensions/functionality/collaboration): расширение связывает редактор с Y.Doc; поле по умолчанию default. В StarterKit отключён undoRedo, используется история CRDT.
- [Hocuspocus hooks](https://tiptap.dev/docs/hocuspocus/server/hooks): hooks авторизации, загрузки и сохранения. Проект фиксирует major 3, совместимый с локальным Node20; major4 требует Node22.
- [Yjs](https://docs.yjs.dev/): общие типы и объединение изменений через encodeStateAsUpdate/applyUpdate.
- [Prisma Migrate](https://www.prisma.io/docs/orm/prisma-migrate/workflows/development-and-production): сохранённые миграции применяются migrate deploy; destructive reset не используется.

Точные установленные версии зафиксированы package-lock.json. Все редакторские расширения локальные и открытые, платные API не требуются.
