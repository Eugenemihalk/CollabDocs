import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
if (!existsSync('.env')) {
  writeFileSync(
    '.env',
    `DATABASE_URL=postgresql://collabdocs:collabdocs@localhost:5432/collabdocs\nJWT_SECRET=${randomBytes(48).toString('hex')}\nCLIENT_URL=http://localhost:5173\nPORT=4000\nCOLLAB_PORT=1234\nSMTP_HOST=localhost\nSMTP_PORT=1025\n`,
    { mode: 0o600 },
  );
}
const env = { ...process.env };
for (const line of readFileSync('.env', 'utf8').split('\n')) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) env[match[1]] = match[2];
}
function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit', env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run('npm', ['ci']);
run('docker', ['compose', 'up', '-d', '--wait', 'postgres', 'mailpit']);
run('npm', ['run', 'db:generate', '-w', 'server']);
run('npm', ['run', 'db:migrate']);
run('npm', ['run', 'db:seed']);
console.log('Готово. Запуск приложения: npm run dev');
