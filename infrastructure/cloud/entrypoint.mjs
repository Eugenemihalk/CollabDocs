import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cloudConfig } from './config.mjs';
const { publicPort, migrationUrl } = cloudConfig(process.env);
const migrationEnv = { ...process.env, DATABASE_URL: migrationUrl };
function execute(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', env });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)),
    );
  });
}
await execute('npm', ['run', 'db:migrate', '-w', 'server'], migrationEnv);
const template = readFileSync('/app/infrastructure/cloud/nginx.conf', 'utf8');
writeFileSync(
  '/tmp/collabdocs-nginx.conf',
  template.replace('__PUBLIC_PORT__', String(publicPort)),
);
const backend = spawn('node', ['server/dist/src/server.js'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: '4000',
    HOCUSPOCUS_PORT: '1234',
    COLLAB_PORT: '1234',
  },
});
const nginx = spawn(
  'nginx',
  ['-c', '/tmp/collabdocs-nginx.conf', '-g', 'daemon off;'],
  { stdio: 'inherit' },
);
function exited(child) {
  return child.exitCode !== null || child.signalCode !== null
    ? Promise.resolve()
    : new Promise((r) => child.once('exit', r));
}
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  backend.kill('SIGTERM');
  nginx.kill('SIGQUIT');
  const timer = setTimeout(() => {
    backend.kill('SIGKILL');
    nginx.kill('SIGKILL');
    process.exit(code);
  }, 25000);
  timer.unref();
  Promise.all([exited(backend), exited(nginx)]).then(() => process.exit(code));
}
backend.on('error', () => stop(1));
nginx.on('error', () => stop(1));
backend.on('exit', (code) => {
  if (!stopping) stop(code || 1);
});
nginx.on('exit', (code) => {
  if (!stopping) stop(code || 1);
});
process.on('SIGTERM', () => stop());
process.on('SIGINT', () => stop());
