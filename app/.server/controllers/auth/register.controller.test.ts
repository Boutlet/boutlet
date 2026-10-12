import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { data, redirect } from 'react-router';
import ts from 'typescript';

function fixture(stored: unknown, visitor = true) {
  const mocks: Record<string, unknown> = {
    'react-router': { data, redirect },
    '~/.server/db/redis/redis': {
      RedisDB: { SESSION: 'session' },
      getRedisJson: async (key: string, db: string) => {
        assert.equal(key, 'register:visitor-id');
        assert.equal(db, 'session');
        return stored;
      },
    },
    '~/.server/lib/request-context': {
      getRequestContext: () => ({
        localize: async () => ({ legal: { terms: 'Terms', privacy: 'Privacy' } }),
        getLanguage: () => 'en',
      }),
    },
    '~/.server/services/cookies/visitor-session.service': {
      visitorSession: async () => ({
        getSession: () => (visitor ? { id: 'visitor-id' } : null),
      }),
    },
    '~/.server/services/legal/legal-documents': {
      getLegalDocument: () => ({ content: 'Legal text' }),
    },
    '~/.server/services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./register.controller.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return () =>
    module.exports.registerLoader({
      request: new Request('https://www.boutlet.io/register'),
      context: {},
    });
}

test('Apple registration displays only a verified email and provider from the server-held session', async () => {
  const result = await fixture({
    email: 'person@example.test',
    provider: 'apple',
    identifier: 'apple-user',
    refreshToken: 'server-only',
    identityToken: 'server-only',
  })();
  assert.deepEqual(result.data.registration, {
    email: 'person@example.test',
    provider: 'apple',
  });
  assert.equal(result.init.headers['Cache-Control'], 'private, no-store');
  assert.ok(!JSON.stringify(result.data).includes('server-only'));
  assert.ok(!JSON.stringify(result.data).includes('apple-user'));
});

test('registration rejects unsupported providers, missing email and absent visitor sessions', async () => {
  for (const [stored, visitor] of [
    [{ email: 'person@example.test', provider: 'unsupported' }, true],
    [{ email: '', provider: 'apple' }, true],
    [{ email: 'person@example.test', provider: 'apple' }, false],
  ] as const) {
    const result = await fixture(stored, visitor)();
    assert.equal(result.status, 302);
    assert.equal(result.headers.get('Location'), '/');
  }
});
