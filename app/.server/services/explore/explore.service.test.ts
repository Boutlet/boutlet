import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ChannelData, SafePost } from '~/common/types/data.types';
import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { PostListFilters } from '~/lib/posts/post-list';

import { type ExploreLoadArgs, loadExploreData } from './explore.service';

const scope = { viewerId: 'viewer', language: 'ko' };
const channels = CURATED_CHANNELS.map(
  ({ slug }) => ({ id: slug, slug, name: `Channel ${slug}` }) as ChannelData,
);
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

describe('Explore data aggregation', () => {
  it('loads one full resource bundle per curated channel and a separate top-three issues page', async () => {
    const requests: PostListFilters[] = [];
    const pages = new Map<string, HomePostsPage>();
    const result = await loadExploreData(args(), {
      loadChannels: async ({ scope: actualScope }) => {
        assert.strictEqual(actualScope, scope);
        return [...channels].reverse();
      },
      loadPage: async ({ scope: actualScope, filters }) => {
        assert.strictEqual(actualScope, scope);
        requests.push(filters);
        const response = page(filters.channelSlug ?? 'issues');
        pages.set(filters.channelSlug ?? 'issues', response);
        return response;
      },
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.equal(requests.length, 7);
    assert.deepEqual(
      requests.find(({ limit }) => limit === 3)?.channelSlugs,
      CURATED_CHANNELS.map(({ slug }) => slug),
    );
    assert.deepEqual(
      result.discoveries.map(({ channel }) => channel.slug),
      CURATED_CHANNELS.map(({ slug }) => slug),
    );
    for (const { channel, filters, page: response } of result.discoveries) {
      assert.equal(filters.limit, 1);
      assert.equal(filters.channelSlug, channel.slug);
      assert.strictEqual(response, pages.get(channel.slug));
      assert.equal(
        response.resources.codeHtmlsByPostId[channel.slug].block,
        '<code>content</code>',
      );
    }
    assert.strictEqual(result.issues, pages.get('issues'));
    assert.strictEqual(
      result.issuesFilters,
      requests.find(({ limit }) => limit === 3),
    );
    assert.equal(result.issuesError, false);
    assert.deepEqual(result.discoveryErrors, []);
  });

  it('applies the browse category while skipping undiscoverable channels', async () => {
    const requests: PostListFilters[] = [];
    const result = await loadExploreData(args({ category: 'trading' }), {
      // The directory excludes private/link-only/inactive channels before this step.
      loadChannels: async () => channels.filter(({ slug }) => slug !== 'onchain-lounge'),
      loadPage: async ({ filters }) => {
        requests.push(filters);
        return page(filters.channelSlug ?? 'issues');
      },
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.equal(requests.length, 2);
    assert.deepEqual(requests.find(({ limit }) => limit === 3)?.channelSlugs, [
      'crypto-research',
    ]);
    assert.equal(result.discoveries.length, 1);
    assert.deepEqual(result.issuesFilters, {
      channelSlugs: ['crypto-research'],
      orderBy: 'weekly-engagement-desc',
      limit: 3,
      excludeBlockedUsers: true,
    });
    for (const filter of requests) {
      assert.equal('keyword' in filter, false);
      assert.equal(filter.orderBy, 'weekly-engagement-desc');
      assert.equal(filter.excludeBlockedUsers, true);
      assert.equal('recentDays' in filter, false);
    }
  });

  it('never turns an empty accessible category into a global posts query', async () => {
    const result = await loadExploreData(args({ category: 'society' }), {
      loadChannels: async () => channels.filter(({ slug }) => slug !== 'why-trending'),
      loadPage: async () => assert.fail('Must not query without accessible channels'),
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.deepEqual(result.issues?.items, []);
    assert.equal(result.issuesFilters, null);
    assert.equal(result.issuesError, false);
    assert.deepEqual(result.discoveries, []);
    assert.deepEqual(result.discoveryErrors, []);
  });

  it('isolates a failed channel and issues query while preserving successful channel order', async () => {
    const errors: string[] = [];
    const result = await loadExploreData(args(), {
      loadChannels: async () => channels,
      loadPage: async ({ filters }) => {
        if (filters.channelSlug === 'crypto-research' || filters.limit === 3)
          throw new Error('Unavailable');
        return page(filters.channelSlug!);
      },
      reportError: (_error, operation) => {
        errors.push(operation);
      },
    });
    assert(result.mode === 'browse');
    assert.equal(result.issues, null);
    assert.equal(result.issuesError, true);
    assert.deepEqual(result.discoveryErrors, ['crypto-research']);
    assert.deepEqual(
      result.issuesFilters?.channelSlugs,
      CURATED_CHANNELS.map(({ slug }) => slug),
    );
    assert.deepEqual(
      result.discoveries.map(({ channel }) => channel.slug),
      CURATED_CHANNELS.filter(({ slug }) => slug !== 'crypto-research').map(
        ({ slug }) => slug,
      ),
    );
    assert.deepEqual(errors.sort(), ['discovery.crypto-research', 'issues']);
  });

  it('reports a directory failure without exposing unrelated posts', async () => {
    const result = await loadExploreData(args({ category: 'ai' }), {
      loadChannels: async () => {
        throw new Error('Database unavailable');
      },
      loadPage: async () => assert.fail('No directory means no posts query'),
      reportError: () => undefined,
    });
    assert(result.mode === 'browse');
    assert.equal(result.issuesError, true);
    assert.equal(result.issues, null);
    assert.deepEqual(result.discoveries, []);
    assert.equal(result.issuesFilters, null);
    assert.deepEqual(result.discoveryErrors, ['ai-frontier']);
  });

  it('bounds a hanging discovery query without losing the other section', async () => {
    const result = await loadExploreData(args({ category: 'ai' }), {
      loadChannels: async () => channels,
      loadPage: async ({ filters }) =>
        filters.limit === 3 ? page('issues') : new Promise<HomePostsPage>(() => {}),
      reportError: () => undefined,
      timeoutMs: 10,
    });
    assert(result.mode === 'browse');
    assert.equal(result.issuesError, false);
    assert.equal(result.issues?.items[0]?.id, 'issues');
    assert.deepEqual(result.discoveryErrors, ['ai-frontier']);
  });

  it('propagates request cancellation rather than displaying an empty/error result', async () => {
    const controller = new AbortController();
    const abort = new DOMException('Navigation changed', 'AbortError');
    const pending = loadExploreData(args({ signal: controller.signal }), {
      loadChannels: async () => {
        controller.abort(abort);
        return channels;
      },
      loadPage: async () => assert.fail('Aborted queries must not run'),
      reportError: () => assert.fail('Cancelled requests are not query failures'),
    });
    await assert.rejects(pending, (error) => error === abort);
  });
});

describe('Explore search feed', () => {
  it('queries a single global first page and keeps its full resource bundle and cursor', async () => {
    const response = { ...page('outside-curated-channel'), nextCursor: 'next-page' };
    const requests: PostListFilters[] = [];
    const result = await loadExploreData(args({ category: 'ai', query: '  지갑  ' }), {
      loadChannels: async () => assert.fail('Search must not load the directory'),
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
        orderBy: 'weekly-engagement-desc',
        limit: 20,
        excludeBlockedUsers: true,
        keyword: '지갑',
      },
    ]);
    assert.strictEqual(result.filters, requests[0]);
    assert.strictEqual(result.posts, response);
    assert.equal(result.postsError, false);
    assert.equal('discoveries' in result, false);
  });

  it('uses latest ordering and bounds the search keyword without restricting channels', async () => {
    const result = await loadExploreData(
      args({ query: 'a'.repeat(500), sort: 'latest' }),
      {
        loadChannels: async () => assert.fail('Search must not load the directory'),
        loadPage: async ({ filters }) => {
          assert.equal(filters.orderBy, 'desc');
          assert.equal(filters.keyword?.length, 120);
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
    let directoryCalls = 0;
    const result = await loadExploreData(args({ query: '  \t  ' }), {
      loadChannels: async () => {
        directoryCalls += 1;
        return [];
      },
      loadPage: async () => assert.fail('An empty directory must not fetch posts'),
      reportError: () => assert.fail('No errors expected'),
    });
    assert(result.mode === 'browse');
    assert.equal(result.query, '');
    assert.equal(directoryCalls, 1);
  });

  it('returns a retryable search error without querying browse fallback sections', async () => {
    const errors: string[] = [];
    const result = await loadExploreData(args({ query: 'AI' }), {
      loadChannels: async () => assert.fail('No browse fallback expected'),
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
    assert.equal(result.filters.keyword, 'AI');
    assert.deepEqual(errors, ['search']);
  });

  it('bounds a hanging search and aborts the underlying request', async () => {
    let pageSignal: AbortSignal | undefined;
    const errors: string[] = [];
    const result = await loadExploreData(args({ query: 'AI' }), {
      loadChannels: async () => assert.fail('Search must not load the directory'),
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
        loadChannels: async () => assert.fail('Search must not load the directory'),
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
