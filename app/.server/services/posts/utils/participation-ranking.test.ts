import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compareParticipationRecommendation,
  type ParticipationRankingCandidate,
  participationRecommendationScore,
} from './participation-ranking';

function candidate(
  id: string,
  overrides: Partial<ParticipationRankingCandidate> = {},
): ParticipationRankingCandidate {
  return {
    id,
    reactionCount: 0,
    commentCount: 0,
    publishedAt: new Date('2026-10-01T00:00:00Z'),
    ...overrides,
  };
}

describe('participation recommendations', () => {
  it('shows an older high-quality contribution before a newer lower-scored one', () => {
    const high = candidate('high', { qualityScoreBps: 9000 });
    const recent = candidate('recent', {
      qualityScoreBps: 6000,
      publishedAt: new Date('2026-10-19T00:00:00Z'),
    });
    assert.deepEqual(
      [recent, high].sort(compareParticipationRecommendation).map((row) => row.id),
      ['high', 'recent'],
    );
  });

  it('lets community engagement surface contributions still awaiting evaluation', () => {
    const evaluated = candidate('evaluated', { qualityScoreBps: 7500 });
    const engaged = candidate('engaged', { reactionCount: 4, commentCount: 4 });
    assert.ok(compareParticipationRecommendation(engaged, evaluated) < 0);
    assert.ok(participationRecommendationScore(engaged) > 52.5);
  });

  it('weights a comment like two reactions', () => {
    assert.equal(
      participationRecommendationScore(candidate('comments', { commentCount: 2 })),
      participationRecommendationScore(candidate('reactions', { reactionCount: 4 })),
    );
  });

  it('caps engagement so volume cannot override the full quality component', () => {
    const viral = candidate('viral', {
      qualityScoreBps: 0,
      reactionCount: Number.MAX_VALUE,
      commentCount: Number.MAX_VALUE,
    });
    assert.equal(participationRecommendationScore(viral), 30);
    assert.equal(
      participationRecommendationScore(candidate('perfect', { qualityScoreBps: 10000 })),
      70,
    );
    assert.ok(
      compareParticipationRecommendation(
        candidate('perfect', { qualityScoreBps: 10000 }),
        viral,
      ) < 0,
    );
  });

  it('preserves evaluated zero instead of treating it as a missing score', () => {
    assert.equal(
      participationRecommendationScore(candidate('zero', { qualityScoreBps: 0 })),
      0,
    );
    for (const qualityScoreBps of [undefined, null]) {
      assert.equal(
        participationRecommendationScore(candidate('missing', { qualityScoreBps })),
        35,
      );
    }
  });

  it('treats malformed quality scores as neutral', () => {
    for (const qualityScoreBps of [NaN, Infinity, -Infinity, -1, 10001, 1.5]) {
      assert.equal(
        participationRecommendationScore(candidate('invalid', { qualityScoreBps })),
        35,
      );
    }
  });

  it('ignores negative and nonfinite counts and rounds fractional counts down', () => {
    for (const value of [-1, NaN, Infinity, -Infinity]) {
      assert.equal(
        participationRecommendationScore(
          candidate('invalid', { reactionCount: value, commentCount: value }),
        ),
        35,
      );
    }
    assert.equal(
      participationRecommendationScore(
        candidate('fractional', { reactionCount: 1.9, commentCount: 2.9 }),
      ),
      participationRecommendationScore(
        candidate('whole', { reactionCount: 1, commentCount: 2 }),
      ),
    );
  });

  it('breaks capped recommendation ties by community engagement before recency', () => {
    const more = candidate('more', { reactionCount: 100 });
    const recent = candidate('recent', {
      reactionCount: 31,
      publishedAt: new Date('2026-10-19T00:00:00Z'),
    });
    assert.equal(participationRecommendationScore(more), 65);
    assert.equal(participationRecommendationScore(recent), 65);
    assert.ok(compareParticipationRecommendation(more, recent) < 0);
  });

  it('uses recent publication then id for deterministic equal recommendations', () => {
    const recent = candidate('recent', {
      publishedAt: new Date('2026-10-19T00:00:00Z'),
    });
    const firstId = candidate('a');
    const lastId = candidate('z');
    const input = [lastId, firstId, recent];
    const expected = ['recent', 'a', 'z'];
    assert.deepEqual(
      input.sort(compareParticipationRecommendation).map((row) => row.id),
      expected,
    );
    assert.deepEqual(
      input
        .reverse()
        .sort(compareParticipationRecommendation)
        .map((row) => row.id),
      expected,
    );
    assert.equal(compareParticipationRecommendation(firstId, firstId), 0);
  });

  it('keeps missing and invalid dates behind real dates without producing NaN ties', () => {
    const rows = [
      candidate('z', { publishedAt: null }),
      candidate('a', { publishedAt: new Date('invalid') }),
      candidate('published'),
    ];
    assert.deepEqual(
      rows.sort(compareParticipationRecommendation).map((row) => row.id),
      ['published', 'a', 'z'],
    );
    assert.equal(compareParticipationRecommendation(rows[1], rows[1]), 0);
  });
});
