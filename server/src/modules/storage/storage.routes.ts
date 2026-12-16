import type { Router } from 'express';
import { ok, uid } from '../../services.js';
import { db, ApiError } from '../../core.js';
import multer from 'multer';
import { mkdir, readFile, unlink } from 'node:fs/promises';
import { join, basename } from 'node:path';
export async function registerStorage(api: Router) {
  const storageDir =
    process.env.UPLOAD_DIR ||
    (basename(process.cwd()) === 'server' ? 'uploads' : 'server/uploads');
  await mkdir(storageDir, { recursive: true });
  const upload = multer({
    dest: storageDir,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, done) =>
      done(
        null,
        ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
          file.mimetype,
        ),
      ),
  });
  api.post('/files', upload.single('file'), async (req, res) => {
    if (!req.file)
      throw new ApiError(
        400,
        'Допустимы изображения PNG, JPEG, WebP, GIF до 5 МБ',
      );
    const bytes = await readFile(req.file.path);
    const valid =
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      (bytes.subarray(0, 4).toString() === 'RIFF' &&
        bytes.subarray(8, 12).toString() === 'WEBP') ||
      ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString());
    if (!valid) {
      await unlink(req.file.path);
      throw new ApiError(400, 'Некорректное изображение');
    }
    const file = await db.fileAsset.create({
      data: {
        ownerId: uid(req),
        path: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
    });
    ok(res, { id: file.id, url: `/api/v1/files/${file.id}` }, 201);
  });
  api.get('/files/:id', async (req, res) => {
    const file = await db.fileAsset.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!file || file.ownerId !== uid(req))
      throw new ApiError(404, 'Файл не найден');
    res.type(file.mimeType).send(await readFile(join(storageDir, file.path)));
  });
}
