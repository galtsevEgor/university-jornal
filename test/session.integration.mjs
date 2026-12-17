import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import prisma from '../prisma/__generated__/index.js';

// Never inherit an application's database, credentials or Redis session namespace.
const env = {
  ...process.env,
  POSTGRES_URI: 'postgresql://test:test@127.0.0.1:15432/scheduling_test',
  REDIS_URI: 'redis://127.0.0.1:16379/15',
  NODE_ENV: 'test',
  APPLICATION_PORT: '18081',
  ALLOWED_ORIGIN: 'http://127.0.0.1:18081',
  SESSION_DOMAIN: '127.0.0.1',
  SESSION_NAME: 'sid',
  SESSION_FOLDER: 'test-' + randomUUID() + ':',
  SESSION_SECRET: randomUUID(),
  COOKIES_SECRET: randomUUID(),
  SESSION_MAX_AGE: '1h',
  SESSION_HTTP_ONLY: 'true',
  SESSION_SECURE: 'false',
};

async function call(path, status, cookie = '', body) {
  const response = await fetch(env.ALLOWED_ORIGIN + path, {
    method: body ? 'POST' : 'GET',
    headers: { cookie, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(4000),
  });
  assert.equal(response.status, status, path + ' returned ' + response.status);
  return response;
}

test('PostgreSQL identity and Redis authorization survive API restart and end on logout', { timeout: 60000 }, async () => {
  const db = new prisma.PrismaClient({ datasourceUrl: env.POSTGRES_URI });
  const email = randomUUID() + '@example.org';
  const password = randomUUID();
  const signup = { name: 'Test student', email, password, passwordRepeat: password };
  let server;
  async function stop() {
    if (!server || server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  async function start() {
    server = spawn(process.execPath, ['dist/main.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
    for (let attempt = 0; attempt < 100; attempt++) {
      assert.equal(server.exitCode, null, 'API process exited before initialization');
      try {
        await call('/group', 401);
        return;
      } catch (err) {
        if (err.cause?.code !== 'ECONNREFUSED') throw err;
        await delay(100);
      }
    }
    assert.fail('API startup timed out');
  }
  try {
    await start();
    await call('/auth/register', 403, '', { ...signup, role: 'ADMIN' });
    const registered = await call('/auth/register', 200, '', signup);
    const { user } = await registered.json();
    assert.equal(user.role, 'STUDENT');
    assert.ok(!Object.hasOwn(user, 'password'));
    const row = await db.user.findUniqueOrThrow({ where: { email } });
    assert.equal(row.id, user.id);
    assert.ok(row.password.startsWith('$argon2'));
    const header = registered.headers.get('set-cookie');
    assert.match(header, /HttpOnly/i);
    const cookie = header.split(';')[0];
    await call('/users', 403, cookie);
    await stop();
    await start();
    await call('/group', 200, cookie);
    await call('/auth/logout', 200, cookie, {});
    await call('/group', 401, cookie);
    const login = await call('/auth/login', 200, '', { email, password });
    const next = login.headers.get('set-cookie').split(';')[0];
    assert.notEqual(next, cookie);
    await call('/group', 200, next);
    await db.user.delete({ where: { email } });
    await call('/group', 401, next);
    await call('/auth/logout', 200, next, {});
  } finally {
    await stop();
    try {
      await db.user.deleteMany({ where: { email } });
    } finally {
      await db.$disconnect();
    }
  }
});
