import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cloudConfig } from '../infrastructure/cloud/config.mjs';
test('requires complete cloud configuration', () =>
  assert.throws(() => cloudConfig({}), /DATABASE_URL/));
test('rejects shared public/internal port', () =>
  assert.throws(
    () =>
      cloudConfig({
        DATABASE_URL: 'postgresql://db',
        JWT_SECRET: 'x'.repeat(48),
        CLIENT_URL: 'https://demo.example',
        PORT: '4000',
      }),
    /PORT/,
  ));
test('requires HTTPS public origin', () =>
  assert.throws(
    () =>
      cloudConfig({
        DATABASE_URL: 'postgresql://db',
        JWT_SECRET: 'x'.repeat(48),
        CLIENT_URL: 'http://demo.example',
      }),
    /HTTPS/,
  ));
test('uses direct URL only for migrations', () => {
  const result = cloudConfig({
    DATABASE_URL: 'postgresql://pooled',
    DIRECT_URL: 'postgresql://direct',
    JWT_SECRET: 'x'.repeat(48),
    CLIENT_URL: 'https://demo.example',
  });
  assert.equal(result.publicPort, 10000);
  assert.equal(result.migrationUrl, 'postgresql://direct');
});

test('allows HTTP localhost only with explicit smoke flag', () => {
  const env = {
    DATABASE_URL: 'postgresql://db',
    JWT_SECRET: 'x'.repeat(48),
    CLIENT_URL: 'http://localhost:8082',
  };
  assert.throws(() => cloudConfig(env), /HTTPS/);
  assert.equal(
    cloudConfig({ ...env, CLOUD_LOCAL_SMOKE: '1' }).publicPort,
    10000,
  );
});
test('smoke flag cannot permit an insecure external origin', () =>
  assert.throws(
    () =>
      cloudConfig({
        DATABASE_URL: 'postgresql://db',
        JWT_SECRET: 'x'.repeat(48),
        CLIENT_URL: 'http://demo.example',
        CLOUD_LOCAL_SMOKE: '1',
      }),
    /HTTPS/,
  ));
test('rejects origin containing path', () =>
  assert.throws(
    () =>
      cloudConfig({
        DATABASE_URL: 'postgresql://db',
        JWT_SECRET: 'x'.repeat(48),
        CLIENT_URL: 'https://demo.example/path',
      }),
    /origin/,
  ));
