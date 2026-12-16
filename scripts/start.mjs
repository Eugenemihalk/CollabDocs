import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
if (!existsSync('.env')) {
  writeFileSync(
    '.env',
    `DATABASE_URL=postgresql://collabdocs:collabdocs@localhost:5432/collabdocs\nJWT_SECRET=${randomBytes(48).toString('hex')}\nCLIENT_URL=http://localhost:5173\nPORT=4000\nHOCUSPOCUS_PORT=1234\nSMTP_HOST=localhost\nSMTP_PORT=1025\n`,
    { mode: 0o600 },
  );
}
const result = spawnSync(
  'docker',
  ['compose', 'up', '--build', '-d', '--wait'],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
