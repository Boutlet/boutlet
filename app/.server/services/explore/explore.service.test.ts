import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';
import type { ExplorePostsRequest } from '~/lib/explore/explore.types';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

import { type ExploreLoadArgs, loadExploreData } from './explore.service';

const scope = { viewerId: 'viewer', language: 'ko' };
function page(id: string): HomePostsPage {
  return {
    items: [{ id }] as SafePost[],
    nextCursor: null,
    fetchedAt: 123,
    resources: {
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsByPostId: { [id]: { block: '<code>content</code>' } },
      paywallsByPostId: {},
      lockedPaywallsByPostId: {},
    },
  };
}
function args(overrides: Partial<ExploreLoadArgs> = {}): ExploreLoadArgs {
  return {
    scope,
    category: 'all',
    query: '',
    signal: new AbortController().signal,
    ...overrides,
  };
}

describe('Explore browse feed', () => {
  it('loads both topic-scoped lists concurrently with complete resource bundles', async () => {
    const requests: ExplorePostsRequest[] = [];
    let release!: () => void;
    const wait = new Promise<void>((resolve) => {
      release = resolve;
    });
    const resultPromise = loadExploreData(args({ category: 'crypto-economy' }), {
      loadDiscoveryPage: async ({ scope: actualScope, request }) => {
        assert.strictEqual(actualScope, scope);
        requests.push(request);
        await wait;
        return page(request.section);
      },
      loadPage: async () =>
        assert.fail('Browse never uses the unscoped generic posts query'),
      reportError: () => assert.fail('No errors expected'),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.deepEqual(requests, [
      { category: 'crypto-economy', section: 'issues' },
      { category: 'crypto-economy', section: 'participation' },
    ]);
    release();
    const result = await resultPromise;
    assert(result.mode === 'browse');
    for (const [key, id] of [
      ['issues', 'issues'],
      ['participation', 'participation'],
    ] as const) {
      assert.deepEqual(result[key], page(id));
    }
    assert.equal(result.issuesError, false);
    assert.equal(result.participationError, false);
    assert.equal('issuesFilters' in result, false);
  });

  for (const failedSection of ['issues', 'participation'] as const) {
    it(`keeps healthy lists when ${failedSection} fails`, async () => {
      const errors: string[] = [];
      const result = await loadExploreData(args(), {
        loadDiscoveryPage: async ({ request }) => {
          if (request.section === failedSection) throw new Error('Unavailable');
          return page(request.section);
        },
        loadPage: async () => assert.fail('No generic fallback'),
        reportError: (_error, operation) => {
          errors.push(operation);
        },
      });
      assert(result.mode === 'browse');
      for (const [section, key, errorKey] of [
        ['issues', 'issues', 'issuesError'],
        ['participation', 'participation', 'participationError'],
      ] as const) {
        assert.equal(result[errorKey], section === failedSection);
        assert.equal(
          result[key]?.items[0]?.id ?? null,
          section === failedSection ? null : section,
        );
      }
      assert.deepEqual(errors, [failedSection]);
    });
  }

  it('represents genuinely empty topic results without an error or unrestricted fallback', async () => {
    const requests: ExplorePostsRequest[] = [];
    const result = await loadExploreData(args({ category: 'crypto-economy' }), {
      loadDiscoveryPage: async ({ request }) => {
        requests.push(request);
        return { ...page('empty'), items: [] };
      },
      loadPage: async () => assert.fail('No global fallback'),
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.equal(requests.length, 2);
    assert(requests.every(({ category }) => category === 'crypto-economy'));
    assert.deepEqual(result.issues?.items, []);
    assert.deepEqual(result.participation?.items, []);
    assert.equal(result.issuesError || result.participationError, false);
  });

  it('bounds one hanging query without discarding the other lists and aborts its signal', async () => {
    let slowSignal: AbortSignal | undefined;
    const result = await loadExploreData(args(), {
      loadDiscoveryPage: async ({ request, signal }) => {
        if (request.section !== 'participation') return page(request.section);
        slowSignal = signal;
        return new Promise<HomePostsPage>(() => {});
      },
      loadPage: async () => assert.fail('No generic fallback'),
      reportError: () => undefined,
      timeoutMs: 10,
    });
    assert(result.mode === 'browse');
    assert.equal(result.participationError, true);
    assert.equal(result.participation, null);
    assert.equal(result.issues?.items[0]?.id, 'issues');
    assert.equal(slowSignal?.aborted, true);
  });

  it('propagates request cancellation and aborts every pending section', async () => {
    const controller = new AbortController();
    const signals: AbortSignal[] = [];
    const abort = new DOMException('Navigation changed', 'AbortError');
    const pending = loadExploreData(args({ signal: controller.signal }), {
      loadDiscoveryPage: async ({ signal }) => {
        signals.push(signal);
        return new Promise<HomePostsPage>(() => {});
      },
      loadPage: async () => assert.fail('No generic fallback'),
      reportError: () => assert.fail('Cancelled requests are not query failures'),
    });
    await new Promise<void>((resolve) => setImmediate(resolve));
    controller.abort(abort);
    await assert.rejects(pending, (error) => error === abort);
    assert.equal(signals.length, 2);
    assert(signals.every((signal) => signal.aborted));
  });
});

describe('Explore search feed', () => {
  it('queries a single global first page and keeps its full resource bundle and cursor', async () => {
    const response = { ...page('outside-curated-channel'), nextCursor: 'next-page' };
    const requests: PostListFilters[] = [];
    const result = await loadExploreData(args({ category: 'ai', query: '  지갑  ' }), {
      loadDiscoveryPage: async () => assert.fail('Search must not load discovery lists'),
      loadPage: async ({ scope: actualScope, filters }) => {
        assert.strictEqual(actualScope, scope);
        requests.push(filters);
        return response;
      },
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'search');
    assert.equal(result.query, '지갑');
    assert.equal(result.sort, 'recommended');
    assert.deepEqual(requests, [
      {
        limit: 20,
        excludeBlockedUsers: true,
        discovery: {
          surface: 'search',
          sort: 'recommended',
          type: 'all',
          topic: 'ai',
          openOnly: false,
          rewardOnly: false,
          keyword: '지갑',
        },
      },
    ]);
    assert.strictEqual(result.filters, requests[0]);
    assert.strictEqual(result.posts, response);
    assert.equal(result.postsError, false);
    assert.equal('issues' in result, false);
  });

  it('uses latest ordering and bounds the search keyword without restricting channels', async () => {
    const result = await loadExploreData(
      args({ query: 'a'.repeat(500), sort: 'latest' }),
      {
        loadDiscoveryPage: async () =>
          assert.fail('Search must not load discovery lists'),
        loadPage: async ({ filters }) => {
          assert.equal(filters.discovery?.sort, 'latest');
          assert.equal(filters.discovery?.keyword?.length, 120);
          assert.equal('channelSlug' in filters, false);
          assert.equal('channelSlugs' in filters, false);
          return page('latest');
        },
        reportError: () => assert.fail('No errors expected'),
      },
    );
    assert(result.mode === 'search');
    assert.equal(result.sort, 'latest');
    assert.equal(result.query.length, 120);
    assert.equal(result.posts?.items[0]?.id, 'latest');
  });

  it('keeps whitespace-only queries in browse mode', async () => {
    let discoveryCalls = 0;
    const result = await loadExploreData(args({ query: '  \t  ' }), {
      loadDiscoveryPage: async ({ request }) => {
        discoveryCalls += 1;
        return page(request.section);
      },
      loadPage: async () => assert.fail('Browse must not fetch search results'),
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.equal(result.query, '');
    assert.equal(discoveryCalls, 2);
  });

  it('returns a retryable search error without querying browse fallback sections', async () => {
    const errors: string[] = [];
    const result = await loadExploreData(args({ query: 'AI' }), {
      loadDiscoveryPage: async () => assert.fail('No browse fallback expected'),
      loadPage: async () => {
        throw new Error('Unavailable');
      },
      reportError: (_error, operation) => {
        errors.push(operation);
      },
    });
    assert(result.mode === 'search');
    assert.equal(result.posts, null);
    assert.equal(result.postsError, true);
    assert.equal(result.filters.discovery?.keyword, 'AI');
    assert.deepEqual(errors, ['search']);
  });

  it('bounds a hanging search and aborts the underlying request', async () => {
    let pageSignal: AbortSignal | undefined;
    const errors: string[] = [];
    const result = await loadExploreData(args({ query: 'AI' }), {
      loadDiscoveryPage: async () => assert.fail('Search must not load discovery lists'),
      loadPage: async ({ signal }) => {
        pageSignal = signal;
        return new Promise<HomePostsPage>(() => {});
      },
      reportError: (_error, operation) => {
        errors.push(operation);
      },
      timeoutMs: 10,
    });
    assert(result.mode === 'search');
    assert.equal(result.postsError, true);
    assert.equal(result.posts, null);
    assert.equal(pageSignal?.aborted, true);
    assert.deepEqual(errors, ['search']);
  });

  it('propagates navigation cancellation rather than returning an error payload', async () => {
    const controller = new AbortController();
    const abort = new DOMException('Navigation changed', 'AbortError');
    await assert.rejects(
      loadExploreData(args({ query: 'AI', signal: controller.signal }), {
        loadDiscoveryPage: async () =>
          assert.fail('Search must not load discovery lists'),
        loadPage: async () => {
          controller.abort(abort);
          return page('cancelled');
        },
        reportError: () => assert.fail('Cancelled requests are not query failures'),
      }),
      (error) => error === abort,
    );
  });
});
