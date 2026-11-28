import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import * as jsxRuntime from 'react/jsx-runtime';
import ts from 'typescript';

import * as document from './paywall-document';
import * as identity from './paywall-editor-session';

type Hook = typeof import('./use-post-editor-paywalls').usePostEditorPaywalls;
type Args = Parameters<Hook>[0];
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Run the real hook's settings and upload callbacks with deterministic React/query boundaries. */
function fixture(overrides: Partial<Args> = {}) {
  const slots: unknown[] = [];
  let cursor = 0;
  const state = <T,>(initial: T) => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = initial;
    return [
      slots[index] as T,
      (value: T | ((previous: T) => T)) => {
        slots[index] =
          typeof value === 'function'
            ? (value as (previous: T) => T)(slots[index] as T)
            : value;
      },
    ] as const;
  };
  const reference = <T,>(initial: T) => {
    const index = cursor++;
    if (!(index in slots)) slots[index] = { current: initial };
    return slots[index] as { current: T };
  };
  const effects: Array<(() => void) | undefined> = [];
  const effect = (run: () => () => void, deps: unknown[]) => {
    const index = cursor++;
    if (!(index in slots) || JSON.stringify(slots[index]) !== JSON.stringify(deps)) {
      effects[index]?.();
      slots[index] = deps;
      effects[index] = run();
    }
  };
  let session = {
    generation: 1,
    session: { viewerId: 'author' as string | null },
  };
  const queries: Array<{
    queryKey: readonly unknown[];
    queryFn: (input: { signal: AbortSignal }) => unknown;
  }> = [];
  const capabilityCalls: unknown[][] = [];
  const capabilities = {
    currencies: [
      {
        id: 'giwa-sepolia:tUSDC',
        network: 'giwa-sepolia',
        networkLabel: 'GIWA Sepolia',
        tokenSymbol: 'tUSDC',
        tokenDecimals: 6,
        testnet: true,
      },
    ],
    maxOptions: 3,
  };
  const messages = {
    frozen: 'Published payment is frozen',
    applyFailed: 'Apply failed',
    uploadFailed: 'Upload failed',
    thumbnail: 'Thumbnail',
  };
  const uploaded = deferred<{ fileId: string; url: string }>();
  const uploads: Array<
    Parameters<
      typeof import('~/lib/api/compose-media/post-media-upload.api').uploadPostMedia
    >[0]
  > = [];
  const uploadStates: boolean[] = [];
  const changes: unknown[] = [];
  const paid = {
    id: 'paid-block',
    type: 'paywall',
    props: {
      key: 'paid',
      title: 'Paid section',
      description: '',
      thumbnailJson: '',
      salePolicyJson: '',
      optionsJson: JSON.stringify([
        {
          id: 'option',
          network: 'giwa-sepolia',
          token: 'tUSDC',
          price: '1.00',
          isDefault: 'true',
        },
      ]),
    },
    children: [],
  };
  const editor = {
    document: [paid],
    isEditable: false,
    getBlock: (id: string) => (id === paid.id ? paid : undefined),
    updateBlock: (_id: string, value: unknown) => {
      changes.push(value);
    },
  };
  const mocks: Record<string, unknown> = {
    'react/jsx-runtime': jsxRuntime,
    react: { useState: state, useRef: reference, useEffect: effect },
    '@tanstack/react-query': {
      useQueryClient: () => ({}),
      useQuery: (options: (typeof queries)[number]) => {
        queries.push(options);
        return {
          data: capabilities,
          isPending: false,
          error: null,
          refetch: async () => {},
        };
      },
    },
    '~/components/ui/primitives/toast': { toast: { add: () => {} } },
    '~/lib/api/compose/paywall.api': {
      getPaywallCapabilities: async (...args: unknown[]) => {
        capabilityCalls.push(args);
        return capabilities;
      },
    },
    '~/lib/api/compose-media/post-media-upload.api': {
      uploadPostMedia: async (input: (typeof uploads)[number]) => {
        uploads.push(input);
        return uploaded.promise;
      },
      validatePostMediaFile: () => 'image',
    },
    '~/lib/lists/list-session': { getListSession: () => session },
    '../../renderer/utils/post-media': {
      resolvePostImage: () => ({ isNsfwBlocked: false }),
    },
    '../serialization/initial-editor-blocks': {
      resolveEditorFileUrl: (file: { publicUrl?: string }) => file.publicUrl,
    },
    './paywall-copy': { paywallCopy: () => messages, usePaywallCopy: () => messages },
    './paywall-editor-session': identity,
    './paywall-document': document,
    './paywall-preview': { PaywallPreview: () => null },
    './paywall-settings': { PaywallSettings: () => null },
  };
  const module = { exports: {} as { usePostEditorPaywalls: Hook } };
  const source = ts.transpileModule(
    readFileSync(new URL('./use-post-editor-paywalls.tsx', import.meta.url), 'utf8'),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  new Function('require', 'module', 'exports', source)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  let args = {
    viewerId: 'author',
    generation: 1,
    enabled: true,
    published: false,
    disabled: false,
    language: 'en',
    editor,
    media: { filesById: {} },
    onUploadStateChange: (pending: boolean) => uploadStates.push(pending),
    ...overrides,
  } as Args;
  return {
    render(next: Partial<Args> = {}) {
      args = { ...args, ...next };
      cursor = 0;
      return module.exports.usePostEditorPaywalls(args);
    },
    settings(value: ReturnType<Hook>) {
      return value.overlays.props.children[0].props;
    },
    dispose() {
      for (const cleanup of effects) cleanup?.();
    },
    setSession(next: typeof session) {
      session = next;
    },
    queries,
    capabilityCalls,
    uploads,
    uploadStates,
    uploaded,
    changes,
    paid,
  };
}

test('capabilities are fetched for the current account session', async (t) => {
  const f = fixture();
  t.after(f.dispose);
  f.render();
  assert.deepEqual(f.queries.at(-1)?.queryKey, ['paywall-capabilities', 'author', 1]);
  const abort = new AbortController();
  await f.queries.at(-1)!.queryFn({ signal: abort.signal });
  assert.deepEqual(f.capabilityCalls, [[abort.signal]]);
  f.setSession({ generation: 1, session: { viewerId: 'different-author' } });
  f.render({ viewerId: 'different-author' });
  assert.deepEqual(f.queries.at(-1)?.queryKey, [
    'paywall-capabilities',
    'different-author',
    1,
  ]);
});

test('paid-section thumbnails use the media upload transport and block completion until it finishes', async (t) => {
  const f = fixture();
  t.after(f.dispose);
  let value = f.render();
  value.actions.edit('paid-block');
  value = f.render();
  const pending = f
    .settings(value)
    .onUploadThumbnail(new File(['image'], 'image.png', { type: 'image/png' }));
  assert.deepEqual(f.uploadStates, [true]);
  assert.equal(f.uploads.length, 1);
  assert.doesNotThrow(() => f.uploads[0].assertCurrent?.());
  f.uploaded.resolve({ fileId: 'teaser', url: 'https://cdn.test/teaser' });
  assert.equal(
    await pending,
    JSON.stringify({ fileId: 'teaser', url: 'https://cdn.test/teaser' }),
  );
  assert.deepEqual(f.uploadStates, [true, false]);
  value = f.render();
  assert.ok(
    f
      .settings(value)
      .thumbnailChoices.some((choice: { fileId: string }) => choice.fileId === 'teaser'),
  );
});

test('switching accounts aborts old thumbnails and rejects stale settings', async (t) => {
  const f = fixture();
  t.after(f.dispose);
  let value = f.render();
  value.actions.edit('paid-block');
  value = f.render();
  const oldSettings = f.settings(value);
  const pending = oldSettings.onUploadThumbnail(
    new File(['image'], 'image.png', { type: 'image/png' }),
  );
  f.setSession({ generation: 1, session: { viewerId: 'replacement-author' } });
  value = f.render({ viewerId: 'replacement-author' });
  assert.equal(f.uploads[0].signal.aborted, true);
  f.uploaded.resolve({ fileId: 'wrong-author-thumbnail', url: 'https://cdn.test/old' });
  await assert.rejects(pending, { name: 'AbortError' });
  assert.throws(() => oldSettings.onApply({ ...f.paid.props, title: 'Stale write' }), {
    name: 'AbortError',
  });
  value.actions.edit('paid-block');
  value = f.render();
  assert.deepEqual(f.settings(value).thumbnailChoices, []);
  assert.equal(f.changes.length, 0);
});

test('a published settings session is view-only, including metadata and thumbnail actions', (t) => {
  const f = fixture({ published: true });
  t.after(f.dispose);
  let value = f.render();
  value.actions.edit('paid-block');
  value = f.render();
  const settings = f.settings(value);
  assert.equal(settings.published, true);
  assert.throws(
    () => settings.onApply({ ...f.paid.props, optionsJson: 'changed payment' }),
    /Published payment is frozen/,
  );
  assert.throws(
    () => settings.onApply({ ...f.paid.props, title: 'Updated public title' }),
    /Published payment is frozen/,
  );
  assert.equal(settings.onUploadThumbnail, undefined);
  assert.equal(settings.onUnwrap, undefined);
  assert.equal(f.changes.length, 0);
});

test('a settings form opened before publishing cannot commit after publication', (t) => {
  const f = fixture();
  t.after(f.dispose);
  let value = f.render();
  value.actions.edit('paid-block');
  value = f.render();
  const settings = f.settings(value);
  assert.equal(settings.published, false);
  f.render({ published: true });
  assert.throws(
    () =>
      settings.onApply({
        ...f.paid.props,
        salePolicyJson:
          '{"saleEndsAt":"2026-12-01T00:00:00Z","freeUnlockAfterSale":false}',
      }),
    /Published payment is frozen/,
  );
  assert.equal(f.changes.length, 0);
});
