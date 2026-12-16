import '../src/config/env.js';
import { db, passwordHash } from '../src/core.js';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import * as Y from 'yjs';
const credentialsPath = resolve(
  process.cwd().endsWith('/server') ? '..' : '.',
  '.demo-credentials.json',
);
let saved: { password: string } | undefined;
try {
  saved = JSON.parse(await readFile(credentialsPath, 'utf8')) as {
    password: string;
  };
} catch {
  /* Credentials are created on the first local setup. */
}
const password =
  process.env.DEMO_PASSWORD ||
  saved?.password ||
  randomBytes(12).toString('base64url');
if (!saved)
  await writeFile(credentialsPath, JSON.stringify({ password }, null, 2), {
    mode: 0o600,
  });
const names = [
  'Анна Смирнова',
  'Михаил Петров',
  'Елена Иванова',
  'Дмитрий Соколов',
];
const emails = ['anna', 'mikhail', 'elena', 'dmitry'].map(
  (n) => `${n}@collabdocs.local`,
);
const users = [];
for (let i = 0; i < 4; i++) {
  const existing = await db.user.findUnique({ where: { email: emails[i] } });
  users.push(
    existing ||
      (await db.user.create({
        data: {
          email: emails[i],
          name: names[i],
          passwordHash: await passwordHash(password),
        },
      })),
  );
}
const owner = users[0];
let folder = await db.folder.findFirst({
  where: { ownerId: owner.id, name: 'Курсовая работа' },
});
if (!folder)
  folder = await db.folder.create({
    data: { ownerId: owner.id, name: 'Курсовая работа', color: '#6366f1' },
  });
if (
  !(await db.folder.findFirst({
    where: { ownerId: owner.id, name: 'Исследования' },
  }))
)
  await db.folder.create({
    data: {
      ownerId: owner.id,
      name: 'Исследования',
      parentId: folder.id,
      color: '#10b981',
    },
  });
const titles = [
  'План разработки веб-приложения',
  'Техническое задание',
  'Протокол встречи команды',
  'Конспект по интернет-технологиям',
  'План курсовой работы',
  'Документация REST API',
  'Архив идей',
];
for (let i = 0; i < titles.length; i++) {
  if (
    await db.document.findFirst({
      where: { ownerId: owner.id, title: titles[i] },
    })
  )
    continue;
  const ydoc = new Y.Doc();
  const fragment = ydoc.getXmlFragment('default');
  const heading = new Y.XmlElement('heading');
  heading.setAttribute('level', '1');
  const headingText = new Y.XmlText();
  headingText.insert(0, titles[i]);
  heading.insert(0, [headingText]);
  const paragraph = new Y.XmlElement('paragraph');
  const text = new Y.XmlText();
  text.insert(
    0,
    'Мы создаём CollabDocs — пространство для совместной работы над документами. Здесь команда обсуждает решения, фиксирует идеи и готовит материалы курсовой работы.',
  );
  paragraph.insert(0, [text]);
  fragment.insert(0, [heading, paragraph]);
  const state = Buffer.from(Y.encodeStateAsUpdate(ydoc));
  const doc = await db.document.create({
    data: {
      title: titles[i],
      ownerId: owner.id,
      folderId: i < 3 ? folder.id : null,
      state,
      preview: paragraph.toString().replace(/<[^>]*>/g, ''),
      deletedAt: i === 6 ? new Date() : null,
    },
  });
  await db.activityLog.create({
    data: {
      documentId: doc.id,
      userId: owner.id,
      action: 'Создание документа',
    },
  });
  if (i === 0) {
    for (let j = 1; j < 4; j++)
      await db.documentMember.create({
        data: {
          documentId: doc.id,
          userId: users[j].id,
          role: (['EDITOR', 'COMMENTER', 'VIEWER'] as const)[j - 1],
        },
      });
    await db.documentFavorite.create({
      data: { documentId: doc.id, userId: owner.id },
    });
    const comment = await db.comment.create({
      data: {
        documentId: doc.id,
        userId: owner.id,
        content: 'Предлагаю начать с архитектуры и схемы базы данных.',
      },
    });
    await db.comment.create({
      data: {
        documentId: doc.id,
        userId: users[1].id,
        parentId: comment.id,
        content: 'Согласен. Подготовлю схему к следующей встрече.',
      },
    });
    await db.documentVersion.create({
      data: {
        documentId: doc.id,
        name: 'Начальная версия',
        authorId: owner.id,
        state,
        preview: 'План разработки веб-приложения',
      },
    });
    await db.notification.create({
      data: {
        userId: users[1].id,
        documentId: doc.id,
        message: 'Анна предоставила вам доступ к плану разработки',
      },
    });
  }
  ydoc.destroy();
}
console.log('Демонстрационные аккаунты:', emails.join(', '));
console.log('Пароль новых аккаунтов:', password);
console.log('Существующие аккаунты и пароли не изменены.');
await db.$disconnect();
