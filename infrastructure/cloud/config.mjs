export function cloudConfig(env) {
  for (const key of ['DATABASE_URL', 'JWT_SECRET', 'CLIENT_URL'])
    if (!env[key]) throw new Error(`Missing ${key}`);
  if (env.JWT_SECRET.length < 32)
    throw new Error('JWT_SECRET must contain at least 32 characters');
  const publicPort = Number(env.PORT || 10000);
  if (
    !Number.isInteger(publicPort) ||
    publicPort < 1024 ||
    publicPort > 65535 ||
    [4000, 1234].includes(publicPort)
  )
    throw new Error(
      'Public PORT must be 1024..65535 excluding internal 4000/1234',
    );
  const origin = new URL(env.CLIENT_URL);
  if (
    origin.protocol !== 'https:' &&
    !(
      env.CLOUD_LOCAL_SMOKE === '1' &&
      ['localhost', '127.0.0.1'].includes(origin.hostname)
    )
  )
    throw new Error('CLIENT_URL must use HTTPS');
  if (origin.origin !== env.CLIENT_URL)
    throw new Error(
      'CLIENT_URL must be an origin without path or trailing slash',
    );
  return { publicPort, migrationUrl: env.DIRECT_URL || env.DATABASE_URL };
}
