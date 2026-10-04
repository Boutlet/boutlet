import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

function load(relative: string, mocks: Record<string, unknown>) {
  const source = readFileSync(new URL(relative, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} as Record<string, any> };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return module.exports;
}
function services() {
  const queries: Array<Record<string, any>> = [];
  const userAccount = {};
  const searchPrisma = async (delegate: unknown, options: Record<string, any>) => {
    assert.equal(delegate, userAccount);
    queries.push(options);
    return { items: [], cursor: null };
  };
  const web = load('./user-accounts-list.service.ts', {
    '~/.server/db/prisma/prisma': { prisma: { userAccount } },
    '~/.server/db/prisma/search/search': { searchPrisma },
  });
  const server = load(
    '../../../../../server/src/services/accounts/accounts-list.service.ts',
    {
      '~/db/prisma/prisma': { prisma: () => ({ userAccount }) },
      '~/db/prisma/search/search': { searchPrisma },
    },
  );
  return { web, server, queries };
}
it('keeps Web SSR and Server API list selection, active ownership and pagination contracts identical', async () => {
  const { web, server, queries } = services();
  for (const args of [
    { userId: 'owner' },
    {
      userId: 'owner',
      kind: 'EOA',
      keyword: '  Main  ',
      orderBy: 'asc',
      limit: 40,
      cursor: 'next-page',
    },
    {
      userId: 'owner',
      kind: 'SMART_ACCOUNT',
      keyword: '  ',
      orderBy: 'desc',
      limit: 100,
    },
  ]) {
    const start = queries.length;
    await web.searchUserAccountsList(args);
    await server.searchAccountsList(args);
    assert.deepEqual(queries[start], queries[start + 1]);
    assert.equal(queries[start].where.userId, 'owner');
    assert.equal(queries[start].where.revokedAt, null);
  }
  const defaults = queries[0];
  assert.deepEqual(defaults.orderBy, [{ createdAt: 'desc' }, { id: 'asc' }]);
  assert.equal(defaults.limit, 40);
  assert.deepEqual(queries[2].where.OR, [
    { label: { contains: 'Main', mode: 'insensitive' } },
    { address: { contains: 'Main', mode: 'insensitive' } },
  ]);
  assert.equal('OR' in queries[4].where, false);
  const schema = load(
    '../../../../../server/src/modules/account/schemas/user-account-response.schema.ts',
    {
      '@prisma/client': {
        UserAccountKind: { EOA: 'EOA', SMART_ACCOUNT: 'SMART_ACCOUNT' },
      },
    },
  ).userAccountResponseSchema;
  assert.deepEqual(web.userAccountListSelect, server.accountListSelect);
  assert.deepEqual(Object.keys(defaults.select), schema.required);
  assert.deepEqual(Object.keys(defaults.select), Object.keys(schema.properties));
  assert.equal(schema.properties.label.nullable, true);
  assert.equal(defaults.select.walletProvider, true);
  assert.equal(schema.properties.walletProvider.nullable, true);
  assert.equal(schema.properties.walletProvider.maxLength, 64);
  assert.equal(schema.properties.verifiedAt.nullable, true);
  for (const privateField of ['userId', 'extra', 'revokedAt'])
    assert.equal(privateField in defaults.select, false);
});
