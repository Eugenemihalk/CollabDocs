import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const env = { ...process.env };
for (const line of readFileSync('.env', 'utf8').split('\n')) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match && !env[match[1]]) env[match[1]] = match[2];
}
const databaseUrl = new URL(
  env.DATABASE_URL ||
    'postgresql://collabdocs:collabdocs@localhost:5432/collabdocs',
);
if (!['localhost', '127.0.0.1'].includes(databaseUrl.hostname))
  throw new Error('Integration runner supports only local PostgreSQL');
databaseUrl.pathname = '/collabdocs_test';
env.DATABASE_URL = databaseUrl.toString();
env.NODE_ENV = 'test';
function run(command, args, capture = false) {
  const result = spawnSync(command, args, {
    env,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout || '';
}
const exists = run(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    'postgres',
    'psql',
    '-U',
    'collabdocs',
    '-d',
    'postgres',
    '-tAc',
    "SELECT 1 FROM pg_database WHERE datname = 'collabdocs_test'",
  ],
  true,
).trim();
if (exists !== '1')
  run('docker', [
    'compose',
    'exec',
    '-T',
    'postgres',
    'psql',
    '-U',
    'collabdocs',
    '-d',
    'postgres',
    '-c',
    'CREATE DATABASE collabdocs_test',
  ]);
run('npm', ['run', 'db:migrate', '-w', 'server']);
run('npm', ['run', 'test:integration', '-w', 'server']);
