const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const source = path.resolve(
  __dirname,
  '../app/.server/services/cookies/user-session.service.ts',
);
function fixture(session, credential, cutoff = null) {
  const reads = [];
  let lookups = 0;
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const stubs = {
    '~/.server/db/prisma/prisma': {
      prisma: {
        userCredential: {
          findUnique: async () => {
            lookups++;
            return credential;
          },
        },
      },
    },
    '~/.server/db/redis/redis': {
      RedisDB: { SESSION: 1 },
      getRedisJson: async (key, db) => {
        reads.push({ key, db });
        return key === 'session-key' ? session : cutoff;
      },
    },
    './cookie.service': {
      userSessionCookie: async () => ({ sessionKey: 'session-key' }),
    },
  };
  const localRequire = (name) =>
    Object.hasOwn(stubs, name) ? stubs[name] : require(name);
  vm.runInThisContext(`(function(require,module,exports){${code}\n})`, {
    filename: source,
  })(localRequire, mod, mod.exports);
  return {
    ...mod.exports,
    reads,
    get lookups() {
      return lookups;
    },
  };
}
const stamp = 1700000000000;
const session = {
  id: 'user',
  credentialId: 'credential',
  authProvider: 'apple',
  refreshedAt: stamp + 5000,
  authenticatedAt: stamp + 2000,
  appleAuthenticatedAt: stamp + 1000,
};
const credential = {
  userId: 'user',
  provider: 'apple',
  identifier: 'apple-sub',
  isActive: true,
  extra: { appleClientId: 'invalid.example.ios', appleRevokedAt: stamp },
};

test('ordinary Web sessions keep existing behavior without an Apple database lookup', async () => {
  for (const value of [
    null,
    { id: 'email-user' },
    { id: 'google-user', authProvider: 'google' },
  ]) {
    const f = fixture(value, null);
    assert.deepEqual(await f.readUserSession('session-key'), value);
    assert.equal(f.lookups, 0);
  }
});
test('Apple Web sessions require a matching active credential and valid authentication timestamps', async () => {
  for (const record of [
    null,
    { ...credential, userId: 'different-user' },
    { ...credential, provider: 'google' },
    { ...credential, isActive: false },
    { ...credential, extra: {} },
  ]) {
    assert.equal(await fixture(session, record).readUserSession('session-key'), null);
  }
  for (const change of [
    { credentialId: undefined },
    { authenticatedAt: undefined },
    { appleAuthenticatedAt: undefined },
    { authenticatedAt: NaN },
    { appleAuthenticatedAt: Infinity },
    { appleAuthenticatedAt: -1 },
  ]) {
    assert.equal(
      await fixture({ ...session, ...change }, credential).readUserSession('session-key'),
      null,
    );
  }
  const f = fixture(session, credential);
  assert.deepEqual(await f.readUserSession('session-key'), session);
});
test('Apple access revocation remains effective after a newer credential has been authorized', async () => {
  const reauthorized = {
    ...credential,
    extra: {
      ...credential.extra,
      appleAuthenticatedAt: stamp + 10000,
      appleRevokedAt: stamp + 3000,
    },
  };
  assert.equal(await fixture(session, reauthorized).readUserSession('session-key'), null);
  const fresh = {
    ...session,
    authenticatedAt: stamp + 12000,
    appleAuthenticatedAt: stamp + 10000,
  };
  assert.deepEqual(
    await fixture(fresh, reauthorized).readUserSession('session-key'),
    fresh,
  );
  assert.equal(
    await fixture(
      { ...fresh, appleAuthenticatedAt: stamp + 3000 },
      reauthorized,
    ).readUserSession('session-key'),
    null,
  );
});
test('Web sessions reject an Apple revocation watermark arriving during signup or reauthorization', async () => {
  for (const cutoff of [stamp + 1000, stamp + 2000, -1, 'invalid', NaN, 1.5]) {
    assert.equal(
      await fixture(session, credential, cutoff).readUserSession('session-key'),
      null,
    );
  }
  const f = fixture(session, credential, stamp);
  assert.deepEqual(await f.readUserSession('session-key'), session);
  assert.match(f.reads[1].key, /^apple-auth-revocation:[a-f0-9]{64}$/);
  assert.equal(f.reads[1].db, 1);
  for (const invalid of [-1, 'invalid', NaN, 1.5]) {
    assert.equal(
      await fixture(session, {
        ...credential,
        extra: { ...credential.extra, appleRevokedAt: invalid },
      }).readUserSession('session-key'),
      null,
    );
  }
});
test('Web userSession and userIdFromSession do not authorize a revoked Apple cookie', async () => {
  const f = fixture(session, { ...credential, isActive: false });
  assert.equal(
    (await f.userSession(new Request('https://example.invalid'))).getSession(),
    null,
  );
  assert.equal(await f.userIdFromSession(new Request('https://example.invalid')), null);
});
