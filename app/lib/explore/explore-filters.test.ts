import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EXPLORE_CATEGORIES } from './explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  EXPLORE_TOPIC_DEFINITIONS,
  exploreSearchFilter,
  getExploreParams,
} from './explore-filters';

describe('Explore topic selection', () => {
  it('keeps the approved order, supports previous trading URLs and normalizes unknown values', () => {
    assert.deepEqual(
      EXPLORE_CATEGORIES.map(({ value }) => value),
      ['all', 'crypto', 'finance', 'ai', 'society'],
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
    assert.equal(
      getExploreParams(new URLSearchParams('category=trading')).category,
      'crypto',
    );
  });

  it('provides classification aliases for every non-all topic', () => {
    for (const { value } of EXPLORE_CATEGORIES) {
      if (value === 'all') continue;
      assert.ok(EXPLORE_TOPIC_DEFINITIONS[value].categories.length);
      assert.ok(EXPLORE_TOPIC_DEFINITIONS[value].tags.length);
    }
    assert.ok(EXPLORE_TOPIC_DEFINITIONS.crypto.categories.includes('cryptocurrency'));
    assert.ok(
      EXPLORE_TOPIC_DEFINITIONS.ai.categories.includes('artificial-intelligence'),
    );
    assert.ok(EXPLORE_TOPIC_DEFINITIONS.finance.categories.includes('stock-market'));
    assert.ok(EXPLORE_TOPIC_DEFINITIONS.society.categories.includes('culture'));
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
});

describe('Explore search filters', () => {
  it('parses the home feed sort and defaults unsupported values to recommended', () => {
    assert.equal(getExploreParams(new URLSearchParams('sort=latest')).sort, 'latest');
    assert.equal(getExploreParams(new URLSearchParams('sort=popular')).sort, 'popular');
    for (const sort of ['', 'constructor']) {
      assert.equal(getExploreParams(new URLSearchParams({ sort })).sort, 'recommended');
    }
  });

  it('uses the same typed discovery contract as home without a channel restriction', () => {
    assert.deepEqual(exploreSearchFilter('에이전트'), {
      limit: 20,
      excludeBlockedUsers: true,
      discovery: {
        surface: 'search',
        sort: 'recommended',
        type: 'all',
        topic: 'all',
        openOnly: false,
        rewardOnly: false,
        keyword: '에이전트',
      },
    });
    assert.deepEqual(exploreSearchFilter('에이전트', 'latest'), {
      limit: 20,
      excludeBlockedUsers: true,
      discovery: {
        surface: 'search',
        sort: 'latest',
        type: 'all',
        topic: 'all',
        openOnly: false,
        rewardOnly: false,
        keyword: '에이전트',
      },
    });
  });
});
