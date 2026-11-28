import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import { data } from 'react-router';
import ts from 'typescript';

function fixture(mobileGoogleLoginEnabled?: string, mobileAppleLoginEnabled?: string) {
  const user = { id: 'viewer', displayName: 'Viewer', handle: 'viewer', role: 'USER' };
  const context = {
    localize: async () => ({ meta: { title: 'Boutlet', description: 'Community' } }),
    getUser: async () => user,
    getLanguage: () => 'en',
    getTheme: () => 'dark',
    getCurrency: () => 'USD',
  };
  const mocks: Record<string, unknown> = {
    'react-router': { data },
    '~/lib/native/boutlet-app': { isBoutletAppUserAgent: () => false },
    '../lib/request-context': { getRequestContext: () => context },
    '../lib/utils': {
      env: (name: string, fallback?: string) =>
        name === 'MOBILE_GOOGLE_LOGIN_ENABLED'
          ? mobileGoogleLoginEnabled || fallback
          : name === 'MOBILE_APPLE_LOGIN_ENABLED'
            ? mobileAppleLoginEnabled || fallback
            : name === 'GOOGLE_ANALYTICS_ENABLED'
              ? 'false'
              : 'https://cdn.boutlet.test',
    },
    '../services/exchanges/tickers.service': {
      getAllExchangeRates: async () => ({ USD: 1 }),
    },
    '../services/logs/error-log.service': {
      withControllerErrorLog: (_: unknown, handler: unknown) => handler,
    },
  };
  const source = readFileSync(new URL('./root.controller.ts', import.meta.url), 'utf8');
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
  return { loader: module.exports.rootLoader, user };
}

it('never serializes session or unrelated request cookies into root loader data', async () => {
  const { loader, user } = fixture();
  const cookie =
    'user=private-session-token; visitor=private-visitor-token; wagmi.store=wallet-state; custom=other-secret';
  for (const path of ['/', '/posts/post-id.data?_routes=root']) {
    const result = await loader({
      request: new Request(`https://boutlet.test${path}`, {
        headers: { Cookie: cookie },
      }),
      context: {},
    });
    const json = JSON.stringify(result.data);
    assert.ok(!Object.hasOwn(result.data, 'cookie'));
    for (const value of [
      'private-session-token',
      'private-visitor-token',
      'wallet-state',
      'other-secret',
    ]) {
      assert.ok(!json.includes(value), `${path}: ${value} must stay on the server`);
    }
    assert.deepEqual(result.data.user, user);
    assert.equal(result.data.lang, 'en');
    assert.equal(result.data.ssrTheme, 'dark');
  }
});

it('publishes a WebApp-controlled mobile Google rollout flag, enabled by default', async () => {
  for (const [setting, enabled] of [
    [undefined, true],
    ['true', true],
    ['false', false],
  ] as const) {
    const { loader } = fixture(setting);
    const result = await loader({
      request: new Request('https://boutlet.test/'),
      context: {},
    });
    assert.equal(result.data.mobileGoogleLoginEnabled, enabled);
  }
});

it('publishes an independent Apple mobile rollout flag enabled by default', async () => {
  for (const [appleSetting, expected] of [
    [undefined, true],
    ['true', true],
    ['false', false],
  ] as const) {
    const { loader } = fixture('false', appleSetting);
    const result = await loader({
      request: new Request('https://boutlet.test/'),
      context: {},
    });
    assert.equal(result.data.mobileAppleLoginEnabled, expected);
    assert.equal(result.data.mobileGoogleLoginEnabled, false);
  }
});
