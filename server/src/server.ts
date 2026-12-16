import './config/env.js';
import { createServer } from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { Server } from '@hocuspocus/server';
import * as Y from 'yjs';
import {
  app,
  setSocket,
  setDisconnect,
  emitDocument,
  setFlushDocument,
} from './app.js';
import { db, secret, verifyToken, permission } from './core.js';
import pino from 'pino';
if (secret.length < 32)
  throw new Error('JWT_SECRET must contain at least 32 characters');
const logger = pino();
const http = createServer(app);
const io = new SocketServer(http, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  },
});
setSocket(io);
io.use((socket, next) => {
  try {
    socket.data.userId = verifyToken(String(socket.handshake.auth.token || ''));
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});
io.on('connection', (socket) => {
  void socket.join(String(socket.data.userId));
});
const collaboration = new Server({
  port: Number(process.env.HOCUSPOCUS_PORT || process.env.COLLAB_PORT || 1234),
  debounce: 1000,
  maxDebounce: 3000,
  async onAuthenticate({ token, documentName, connectionConfig }) {
    const userId = verifyToken(token);
    const [id, generation] = documentName.split(':');
    const doc = await permission(id, userId);
    if (doc.generation !== Number(generation))
      throw new Error('Document generation changed');
    connectionConfig.readOnly = !['OWNER', 'EDITOR'].includes(doc.role);
    return { userId, id, generation: Number(generation) };
  },
  async onLoadDocument({ documentName, document }) {
    const [id, generation] = documentName.split(':');
    const doc = await db.document.findUniqueOrThrow({ where: { id } });
    if (doc.generation !== Number(generation))
      throw new Error('Stale generation');
    if (doc.state) Y.applyUpdate(document, new Uint8Array(doc.state));
    return document;
  },
  async onStoreDocument({ documentName, document }) {
    const [id, generation] = documentName.split(':');
    const state = Buffer.from(Y.encodeStateAsUpdate(document));
    const preview = document
      .getXmlFragment('default')
      .toString()
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const result = await db.document.updateMany({
      where: { id, generation: Number(generation), deletedAt: null },
      data: { state, preview },
    });
    if (result.count) {
      const last = await db.documentVersion.findFirst({
        where: { documentId: id },
        orderBy: { createdAt: 'desc' },
      });
      if (
        (!last || Date.now() - last.createdAt.getTime() > 600000) &&
        (!last || !Buffer.from(last.state).equals(state))
      )
        await db.documentVersion.create({
          data: {
            documentId: id,
            name: 'Автоматическая версия',
            authorId: 'system',
            state,
            preview,
          },
        });
      await emitDocument(id, 'document:saved');
    }
  },
});
setFlushDocument(async (id) => {
  for (const [name, document] of collaboration.hocuspocus.documents) {
    if (!name.startsWith(`${id}:`)) continue;
    await db.document.updateMany({
      where: { id, generation: Number(name.split(':')[1]) },
      data: {
        state: Buffer.from(Y.encodeStateAsUpdate(document)),
        preview: document
          .getXmlFragment('default')
          .toString()
          .replace(/<[^>]*>/g, ' '),
      },
    });
  }
});
setDisconnect((id) => {
  for (const [name, doc] of collaboration.hocuspocus.documents) {
    if (name.startsWith(`${id}:`))
      doc.getConnections().forEach((connection) => connection.close());
  }
  void emitDocument(id, 'document:access-changed');
});
await db.$connect();
await collaboration.listen();
http.listen(Number(process.env.PORT || 4000), () =>
  logger.info('CollabDocs API listening'),
);
async function shutdown() {
  await collaboration.destroy();
  io.close();
  http.close();
  await db.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
