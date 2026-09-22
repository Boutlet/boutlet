import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createRequestHandler,
  data,
  type LoaderFunctionArgs,
  redirect,
  RouterContextProvider,
  type ServerBuild,
  UNSAFE_ErrorResponseImpl,
} from 'react-router';

import handleRequest from '../../../entry.server';
import { currencyAction } from '../../controllers/settings/currency.controller';
import { languageAction } from '../../controllers/settings/language.controller';
import { themeAction } from '../../controllers/settings/theme.controller';
import { HttpException } from '../../lib/exceptions';
import { createRequestMiddleware } from '../../lib/request-context';
import type { ErrorLogRecord } from './error-log.core';
import { createControllerErrorHandlers } from './error-log.service';

test('controller, cloned Request and framework wrapper share an event; separate failures do not', async (t) => {
  t.mock.method(console, 'error', () => {});
  const records: ErrorLogRecord[] = [];
  const api = createControllerErrorHandlers(async (record) => {
    records.push(record);
  });
  const request = new Request('http://localhost/page?token=secret', {
    headers: { 'x-request-id': 'proxy-id' },
  });
  const context = new RouterContextProvider();
  const error = new Error('failure');
  const loader = api.withControllerErrorLog(
    { kind: 'loader', operation: 'rootLoader' },
    async (_args: LoaderFunctionArgs) => {
      throw error;
    },
  );
  await assert.rejects(
    loader({
      request: request.clone(),
      context,
      params: {},
      url: new URL(request.url),
      pattern: '/',
    }),
    (value) => value === error,
  );
  await api.reportControllerError(
    new UNSAFE_ErrorResponseImpl(500, 'Internal Server Error', error, true),
    { request, context, kind: 'render', operation: 'handleError' },
  );
  await api.reportControllerError(new Error('failure'), {
    request,
    context,
    kind: 'loader',
    operation: 'otherLoader',
  });
  assert.equal(records.length, 2);
  assert.equal(records[0].kind, 'loader');
  assert.equal(records[0].operation, 'rootLoader');
  assert.equal(records[0].requestId, 'proxy-id');
  assert.equal(records[0].path, '/page');
});

test('Response, redirect, thrown data and successful return values retain identity and headers', async (t) => {
  t.mock.method(console, 'error', () => {});
  const records: ErrorLogRecord[] = [];
  const api = createControllerErrorHandlers(async (record) => {
    records.push(record);
  });
  const args = {
    request: new Request('http://localhost'),
    context: new RouterContextProvider(),
    params: {},
    url: new URL('http://localhost/'),
    pattern: '/',
  };
  const options = { ...args, kind: 'action' as const, operation: 'settings' };
  for (const value of [
    redirect('/next'),
    data({ ok: false }, { status: 400 }),
    new Response('unavailable', { status: 503, headers: { 'Retry-After': '60' } }),
  ]) {
    const loader = api.withControllerErrorLog(options, () => {
      throw value;
    });
    await assert.rejects(loader(args), (error) => error === value);
    await assert.rejects(
      api.handleControllerError(value, options),
      (error) => error === value,
    );
  }
  assert.equal(records.length, 1);
  const response = new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': 'theme=dark' },
  });
  assert.equal(await api.withControllerErrorLog(options, () => response)(args), response);
  assert.equal(response.headers.get('Set-Cookie'), 'theme=dark');
});

test('handled errors preserve action shape, skip expected errors and survive storage failures', async (t) => {
  t.mock.method(console, 'error', () => {});
  let calls = 0;
  const api = createControllerErrorHandlers(async () => {
    calls++;
    throw new Error('Mongo offline');
  });
  const options = {
    request: new Request('http://localhost', { method: 'POST' }),
    kind: 'action' as const,
    operation: 'settings',
  };
  const expected = new HttpException(400, 'Invalid theme', 'theme');
  const result = await api.handleControllerError(expected, options);
  assert.deepEqual(result.data, { error: { message: 'Invalid theme', path: 'theme' } });
  assert.equal(result.init.status, 400);
  assert.equal(calls, 0);
  await api.reportControllerError(expected, { ...options, includeExpectedErrors: true });
  assert.equal(calls, 1);
  const unexpected = await api.handleControllerError(new Error('failure'), options);
  assert.equal(unexpected.init.status, 500);
  assert.equal(calls, 2);
  const abort = new AbortController();
  abort.abort();
  await api.reportControllerError(abort.signal.reason, {
    ...options,
    request: new Request('http://localhost', { signal: abort.signal }),
  });
  assert.equal(calls, 2);
});

test('all settings actions keep their cookie responses with Mongo/auth unavailable', async (t) => {
  t.mock.method(console, 'error', () => {});
  const middleware = createRequestMiddleware({
    readSession: async () => {
      throw new Error('Auth must stay lazy');
    },
    readUser: async () => {
      throw new Error('User must stay lazy');
    },
    loadLocale: async () => {
      throw new Error('Locale must stay lazy');
    },
    createCookies: () =>
      ({
        getLanguage: () => 'en',
        getCurrency: () => 'USD',
        getTheme: () => 'dark',
        getUserSessionKey: () => null,
        getVisitorSessionKey: () => null,
        setLanguage: () => 'language=en; HttpOnly',
        setCurrency: () => 'currency=USD; HttpOnly',
        setTheme: () => 'theme=dark; HttpOnly',
      }) as never,
  });
  for (const [action, name, value] of [
    [themeAction, 'theme', 'dark'],
    [currencyAction, 'currency', 'USD'],
    [languageAction, 'language', 'en'],
  ] as const) {
    const request = new Request('http://localhost/api/' + name, {
      method: 'POST',
      headers: {
        'Content-Type':
          name === 'theme' ? 'application/json' : 'application/x-www-form-urlencoded',
      },
      body: name === 'theme' ? JSON.stringify({ theme: value }) : `${name}=${value}`,
    });
    const args = {
      request,
      context: new RouterContextProvider(),
      params: {},
      url: new URL(request.url),
      pattern: '/',
    };
    await middleware(args, async () => new Response());
    const response = (await action(args)) as unknown as Response;
    assert.equal(response.status, name === 'theme' ? 204 : 200);
    assert.ok(response.headers.get('Set-Cookie').includes(`${name}=${value}`));
    if (name !== 'theme') assert.deepEqual(await response.json(), { [name]: value });
  }
});

test('real React Router document and .data requests log wrapped failures only once', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const scenario of ['wrapped', 'unwrapped', 'render']) {
    for (const path of scenario === 'render' ? ['/'] : ['/', '/_.data']) {
      const records: ErrorLogRecord[] = [];
      const api = createControllerErrorHandlers(async (record) => {
        records.push(record);
      });
      const pending: Promise<void>[] = [];
      const build = {
        entry: {
          module: {
            default: handleRequest,
            handleError: (error: unknown, args: LoaderFunctionArgs) => {
              pending.push(
                api.reportControllerError(error, {
                  ...args,
                  kind: 'render',
                  operation: 'global',
                }),
              );
            },
          },
        },
        routes: {
          root: {
            id: 'root',
            path: '',
            module: {
              default: () => {
                if (scenario === 'render') throw new Error('SSR render failed');
                return null;
              },
              ErrorBoundary: () => null,
              loader:
                scenario === 'render'
                  ? () => null
                  : scenario === 'unwrapped'
                    ? () => {
                        throw new Error('Unwrapped loader failed');
                      }
                    : api.withControllerErrorLog(
                        { kind: 'loader', operation: 'rootLoader' },
                        async (_args: LoaderFunctionArgs) => {
                          throw new Error('Prisma down');
                        },
                      ),
            },
          },
        },
        assets: {
          routes: {
            root: {
              id: 'root',
              path: '',
              module: '/root.js',
              imports: [],
              hasLoader: true,
              hasAction: false,
              hasErrorBoundary: true,
            },
          },
          entry: { module: '/entry.js', imports: [] },
          url: '/manifest.js',
          version: 'test',
        },
        future: {},
        ssr: true,
        isSpaMode: false,
        prerender: [],
        routeDiscovery: { mode: 'initial', manifestPath: '/__manifest' },
        publicPath: '/',
        assetsBuildDirectory: 'build/client',
      } as unknown as ServerBuild;
      const response = await createRequestHandler(
        build,
        'test',
      )(new Request('http://localhost' + path));
      await response.text();
      await Promise.all(pending);
      assert.equal(response.status, 500, `${scenario}: ${path}`);
      assert.equal(records.length, 1, `${scenario}: ${path}`);
      assert.equal(
        records[0].operation,
        scenario === 'wrapped' ? 'rootLoader' : 'global',
      );
    }
  }
});
