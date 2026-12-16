import {
  registerPasskeyLogin,
  registerPasskeyManagement,
} from './modules/passkeys/passkeys.routes.js';
import pino from 'pino';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import swaggerUi from 'swagger-ui-express';
import { db, ApiError, verifyToken } from './core.js';
import { ok } from './services.js';
export {
  setSocket,
  setDisconnect,
  setFlushDocument,
  emitDocument,
} from './services.js';
import { registerAuth } from './modules/auth/auth.routes.js';
import { registerUsers } from './modules/users/users.routes.js';
import { registerDocuments } from './modules/documents/documents.routes.js';
import { registerFolders } from './modules/folders/folders.routes.js';
import { registerPermissions } from './modules/permissions/permissions.routes.js';
import { registerComments } from './modules/comments/comments.routes.js';
import { registerVersions } from './modules/versions/versions.routes.js';
import { registerNotifications } from './modules/notifications/notifications.routes.js';
import { registerStorage } from './modules/storage/storage.routes.js';
const logger = pino();
export const app = express();
const proxyHops = Number(process.env.TRUST_PROXY || 0);
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5)
  throw new Error('TRUST_PROXY must be an integer from 0 to 5');
if (proxyHops) app.set('trust proxy', proxyHops);
app.use(
  helmet(),
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }),
  express.json({ limit: '2mb' }),
  cookieParser(),
);
app.use((req, res, next) => {
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
    req.headers.origin &&
    req.headers.origin !== (process.env.CLIENT_URL || 'http://localhost:5173')
  ) {
    res.status(403).json({
      success: false,
      error: { code: 'ORIGIN', message: 'Недопустимый источник' },
    });
    return;
  }
  next();
});
const api = express.Router();
app.use('/api/v1', api);
for (const param of ['id', 'userId', 'commentId', 'versionId', 'invitationId'])
  api.param(param, (_req, _res, next, value) => {
    if (!z.uuid().safeParse(value).success) {
      next(new ApiError(400, 'Некорректный идентификатор'));
      return;
    }
    next();
  });
api.get('/health', async (_req, res) => {
  await db.$queryRaw`SELECT 1`;
  ok(res, { status: 'ok' });
});
registerAuth(api);
registerPasskeyLogin(api);
api.use((req, _res, next) => {
  try {
    (req as Request & { userId: string }).userId = verifyToken(
      (req.headers.authorization || '').replace(/^Bearer /, ''),
    );
    next();
  } catch {
    next(new ApiError(401, 'Требуется вход'));
  }
});
registerUsers(api);
registerPasskeyManagement(api);
registerDocuments(api);
registerFolders(api);
registerPermissions(api);
registerComments(api);
registerVersions(api);
registerNotifications(api);
await registerStorage(api);
import { spec } from './openapi.js';
app.get('/api/openapi.json', (_req, res) => res.json(spec));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION',
        message: 'Проверьте введённые данные',
        details: err.issues,
      },
    });
    return;
  }
  const conflict =
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
  const status = err instanceof ApiError ? err.status : conflict ? 409 : 500;
  if (status === 500)
    logger.error(
      {
        errorType: err instanceof Error ? err.name : 'Unknown',
        detail:
          err instanceof Error
            ? err.message.split('\n').filter(Boolean).at(-1)
            : 'Unknown error',
        code:
          err instanceof Prisma.PrismaClientKnownRequestError
            ? err.code
            : undefined,
      },
      'Request failed',
    );
  res.status(status).json({
    success: false,
    error: {
      code: conflict ? 'CONFLICT' : String(status),
      message:
        err instanceof ApiError
          ? err.message
          : conflict
            ? 'Запись уже существует'
            : 'Ошибка сервера',
    },
  });
});
