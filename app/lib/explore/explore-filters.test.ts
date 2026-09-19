import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CURATED_CHANNELS } from '../channels/curated-channels';
import { EXPLORE_CATEGORIES } from './explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  exploreDiscoveryFilter,
  exploreIssuesFilter,
  exploreSearchFilter,
  getExploreChannelSlugs,
  getExploreParams,
} from './explore-filters';

describe('Explore filter selection', () => {
  it('keeps the requested category order and normalizes unknown URL values', () => {
    assert.deepEqual(
      EXPLORE_CATEGORIES.map(({ label }) => label),
      ['전체', '사회, 트렌드', '트레이딩', 'AI'],
    );
    for (const category of ['', 'constructor', 'AI', 'other']) {
      assert.equal(getExploreParams(new URLSearchParams({ category })).category, 'all');
    }
    for (const { value } of EXPLORE_CATEGORIES) {
      assert.equal(
        getExploreParams(new URLSearchParams({ category: value })).category,
        value,
      );
    }
  });

  it('trims and bounds search text while retaining the selected category', () => {
    assert.deepEqual(
      getExploreParams(new URLSearchParams({ category: 'ai', q: '  에이전트  ' })),
      { category: 'ai', query: '에이전트', sort: 'recommended' },
    );
    assert.equal(
      getExploreParams(new URLSearchParams({ q: 'a'.repeat(500) })).query.length,
      EXPLORE_QUERY_MAX_LENGTH,
    );
    assert.deepEqual(getExploreParams(new URLSearchParams()), {
      category: 'all',
      query: '',
      sort: 'recommended',
    });
  });

  it('maps categories only to curated channels and retains their directory order', () => {
    assert.deepEqual(
      getExploreChannelSlugs('all'),
      CURATED_CHANNELS.map(({ slug }) => slug),
    );
    assert.deepEqual(getExploreChannelSlugs('society'), ['why-trending']);
    assert.deepEqual(getExploreChannelSlugs('trading'), [
      'crypto-research',
      'onchain-lounge',
    ]);
    assert.deepEqual(getExploreChannelSlugs('ai'), ['ai-frontier']);
  });

  it('uses all-history weekly recommendation with consistent search and blocked-user filters', () => {
    assert.deepEqual(exploreIssuesFilter(['why-trending'], '뉴스'), {
      channelSlugs: ['why-trending'],
      orderBy: 'weekly-engagement-desc',
      limit: 3,
      excludeBlockedUsers: true,
      keyword: '뉴스',
    });
    assert.deepEqual(exploreDiscoveryFilter('why-trending', '뉴스'), {
      channelSlug: 'why-trending',
      orderBy: 'weekly-engagement-desc',
      limit: 1,
      excludeBlockedUsers: true,
      keyword: '뉴스',
    });
    assert.equal('keyword' in exploreDiscoveryFilter('dev-hub', ''), false);
    assert.equal('recentDays' in exploreIssuesFilter(['dev-hub'], ''), false);
  });
});

describe('Explore search filters', () => {
  it('parses the home feed sort and defaults unsupported values to recommended', () => {
    assert.equal(getExploreParams(new URLSearchParams('sort=latest')).sort, 'latest');
    for (const sort of ['', 'popular', 'constructor']) {
      assert.equal(getExploreParams(new URLSearchParams({ sort })).sort, 'recommended');
    }
  });

  it('searches all accessible posts using the home page size and sort, without category bounds', () => {
    assert.deepEqual(exploreSearchFilter('에이전트'), {
      orderBy: 'weekly-engagement-desc',
      limit: 20,
      excludeBlockedUsers: true,
      keyword: '에이전트',
    });
    assert.deepEqual(exploreSearchFilter('에이전트', 'latest'), {
      orderBy: 'desc',
      limit: 20,
      excludeBlockedUsers: true,
      keyword: '에이전트',
    });
  });
});
