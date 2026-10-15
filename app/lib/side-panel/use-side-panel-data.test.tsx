import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

type QueryState = {
  isPending: boolean;
  isFetching: boolean;
  error: Error | null;
  data?: { payload: { id: string } };
};

type RootData = { lang: string; user?: { id: string } };

function fixture({
  desktop = true,
  root = { lang: 'ko', user: { id: 'viewer-one' } },
  query = { isPending: true, isFetching: true, error: null },
}: {
  desktop?: boolean;
  root?: RootData | null;
  query?: QueryState;
} = {}) {
  let options: Record<string, unknown> = {};
  const mocks: Record<string, unknown> = {
    '@tanstack/react-query': {
      useQueryClient: () => ({}),
      useQuery: (value: Record<string, unknown>) => {
        options = value;
        return query;
      },
    },
    '~/hooks/use-media-query': { useDesktopQuery: () => desktop },
    '~/hooks/use-root-loader-data': { default: () => root },
    './side-panel-cache': {
      sidePanelOptions: (_client: unknown, scope: unknown, request: unknown) => ({
        queryKey: [scope, request],
      }),
      fromSidePanelCache: (cached: NonNullable<QueryState['data']>) => cached.payload,
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL('./use-side-panel-data.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const module = {
    exports: {} as {
      useSidePanelData: (request: { context: string }) => Omit<QueryState, 'data'> & {
        isInitialPending: boolean;
        scope: { language: string; viewerId: string | null };
        data?: { id: string };
      };
    },
  };
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      if (Object.hasOwn(mocks, name)) return mocks[name];
      throw new Error(`Unexpected live dependency: ${name}`);
    },
    module,
    module.exports,
  );
  const result = module.exports.useSidePanelData({ context: 'default' });
  return { result, options };
}

it('marks the first enabled sidebar request as pending in the current viewer and language scope', () => {
  const { result, options } = fixture();
  assert.equal(result.isInitialPending, true);
  assert.equal(result.data, undefined);
  assert.equal(options.enabled, true);
  assert.equal(options.refetchInterval, 60_000);
  assert.deepEqual(result.scope, { viewerId: 'viewer-one', language: 'ko' });
  assert.deepEqual(options.queryKey, [result.scope, { context: 'default' }]);
});

it('never advertises a loading sidebar when the desktop query or root data is unavailable', () => {
  for (const unavailable of [{ desktop: false }, { root: null }]) {
    const { result, options } = fixture(unavailable);
    assert.equal(result.isInitialPending, false);
    assert.equal(result.data, undefined);
    assert.equal(options.enabled, false);
    assert.equal(options.refetchInterval, false);
  }
});

it('retains usable cached content during background refresh without returning to initial loading', () => {
  const payload = { id: 'cached-sidebar' };
  const { result } = fixture({
    query: {
      isPending: false,
      isFetching: true,
      error: null,
      data: { payload },
    },
  });
  assert.equal(result.isInitialPending, false);
  assert.equal(result.isFetching, true);
  assert.equal(result.data, payload);
});

it('ends loading on failure and preserves the safety guard against showing cached error data', () => {
  const error = new Error('sidebar access unavailable');
  const { result } = fixture({
    query: {
      isPending: false,
      isFetching: false,
      error,
      data: { payload: { id: 'previously-visible-sidebar' } },
    },
  });
  assert.equal(result.isInitialPending, false);
  assert.equal(result.error, error);
  assert.equal(result.data, undefined);
});

it('does not expose cached sidebar content when the desktop query is disabled', () => {
  const { result } = fixture({
    desktop: false,
    query: {
      isPending: false,
      isFetching: false,
      error: null,
      data: { payload: { id: 'desktop-sidebar' } },
    },
  });
  assert.equal(result.isInitialPending, false);
  assert.equal(result.data, undefined);
});
