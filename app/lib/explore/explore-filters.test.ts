import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EXPLORE_CATEGORIES } from './explore.types';
import {
  EXPLORE_QUERY_MAX_LENGTH,
  EXPLORE_TOPIC_DEFINITIONS,
  exploreSearchFilter,
  getExploreParams,
  getExploreSearchSelection,
} from './explore-filters';

describe('Explore topic selection', () => {
  it('lists the combined category in order and normalizes legacy and unknown URLs', () => {
    assert.deepEqual(
      EXPLORE_CATEGORIES.map(({ value }) => value),
      ['all', 'crypto-economy', 'ai', 'society'],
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
    for (const category of ['crypto', 'finance', 'trading']) {
      assert.equal(
        getExploreParams(new URLSearchParams({ category })).category,
        'crypto-economy',
      );
    }
  });

  it('provides classification aliases for every non-all topic', () => {
    for (const { value } of EXPLORE_CATEGORIES) {
      if (value === 'all') continue;
      assert.ok(EXPLORE_TOPIC_DEFINITIONS[value].categories.length);
      assert.ok(EXPLORE_TOPIC_DEFINITIONS[value].tags.length);
    }
    const combined = EXPLORE_TOPIC_DEFINITIONS['crypto-economy'];
    assert.ok(combined.categories.includes('cryptocurrency'));
    assert.ok(combined.categories.includes('stock-market'));
    assert.ok(combined.tags.includes('주식'));
    assert.ok(
      EXPLORE_TOPIC_DEFINITIONS.ai.categories.includes('artificial-intelligence'),
    );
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
  it('normalizes legacy and combined topics without dropping the selected search filters', () => {
    for (const topic of ['crypto', 'finance', 'trading', 'crypto-economy']) {
      assert.deepEqual(
        getExploreSearchSelection(
          new URLSearchParams({ topic, sort: 'latest', type: 'post' }),
        ),
        {
          topic: 'crypto-economy',
          sort: 'latest',
          type: 'post',
          openOnly: false,
          rewardOnly: false,
        },
      );
    }
  });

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
