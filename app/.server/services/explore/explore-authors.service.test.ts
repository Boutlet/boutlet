import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

function fixture() {
  const calls: any[] = [];
  const resources = () => ({
    filesById: {},
    linkPreviewsById: {},
    codeHtmlsByPostId: {},
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  });
  const mocks: Record<string, unknown> = {
    '~/lib/channels/curated-channels': {
      CURATED_CHANNELS: [{ slug: 'ai-frontier' }, { slug: 'crypto-trading' }],
    },
    '../posts/home-posts.dto': { toHomePostsPage: (value: unknown) => value },
    '../discovery/discovery-posts.service': {
      searchDiscoveryPosts: async (args: any) => {
        calls.push(args);
        args.signal.throwIfAborted();
        const items = args.distinctAuthors
          ? [
              { id: 'best-a', authorId: 'a' },
              { id: 'best-b', authorId: 'b' },
            ]
          : args.authorId === 'a'
            ? [{ id: 'latest-a', authorId: 'a' }]
            : [];
        return { items, nextCursor: null, resources: resources(), fetchedAt: 1 };
      },
    },
  };
  const module = { exports: {} as any };
  const code = ts.transpileModule(
    readFileSync(new URL('./explore-authors.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  new Function('require', 'module', 'exports', code)(
    (name: string) => {
      if (!(name in mocks)) throw new Error(`Unexpected live dependency ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return { calls, load: module.exports.loadExploreAuthors };
}

it('ranks distinct visible authors using cached candidates, then rechecks latest public posts for each', async () => {
  const f = fixture();
  const result = await f.load({
    scope: { viewerId: 'viewer', language: 'ja' },
    signal: new AbortController().signal,
  });
  assert.deepEqual(
    result.items.map((post: any) => post.id),
    ['latest-a'],
  );
  assert.equal(result.nextCursor, null);
  assert.equal(f.calls[0].distinctAuthors, true);
  assert.equal(f.calls[0].requireReaction, true);
  assert.deepEqual(f.calls[0].excludeAuthorIds, ['viewer']);
  assert.deepEqual(f.calls[0].channelSlugs, ['ai-frontier', 'crypto-trading']);
  for (const call of f.calls) {
    assert.equal(call.surface, 'sidebar');
    assert.equal(call.userId, 'viewer');
    assert.equal(call.requireVisibleAuthor, true);
    assert.equal(call.summary, true);
  }
  assert.deepEqual(
    f.calls.slice(1).map((call) => [call.authorId, call.sort, call.limit]),
    [
      ['a', 'latest', 1],
      ['b', 'latest', 1],
    ],
  );
  assert.ok(f.calls.slice(1).every((call) => call.channelSlugs === undefined));
});

it('propagates cancellation before querying author detail pages', async () => {
  const f = fixture();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    f.load({ scope: { viewerId: null, language: 'ko' }, signal: controller.signal }),
    { name: 'AbortError' },
  );
  assert.equal(f.calls.length, 1);
});
