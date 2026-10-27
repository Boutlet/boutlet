import assert from 'node:assert/strict';
import { test } from 'node:test';

import { homeAgeWeight, homeRecommendedScore } from './discovery-home-score';

const now = new Date('2026-10-27T00:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000);

test('home age weights distinguish each day, then continue declining across weeks', () => {
  const days = [0, 1, 2, 3, 4, 5, 6, 7, 14, 21, 28];
  for (let i = 1; i < days.length; i++)
    assert(homeAgeWeight(days[i]) < homeAgeWeight(days[i - 1]));
  assert(homeAgeWeight(7) < 0.11);
  assert(homeAgeWeight(14) < 0.05);
  assert(Math.abs(homeAgeWeight(7 - 0.000001) - homeAgeWeight(7 + 0.000001)) < 0.00001);
});

test('a fresh post needs no engagement and exposure counts cannot dominate real reactions', () => {
  assert(homeRecommendedScore({}, now, now) > 0);
  assert(
    homeRecommendedScore({ reactionCount: 10 }, daysAgo(1), now) >
      homeRecommendedScore({ viewCount: 1000000 }, daysAgo(1), now),
  );
  assert(
    homeRecommendedScore({ reactionCount: 10 }, daysAgo(1), now) >
      homeRecommendedScore({ reactionCount: 100 }, daysAgo(14), now),
  );
  assert(
    Number.isFinite(
      homeRecommendedScore({ reactionCount: NaN, commentCount: -1 }, now, now),
    ),
  );
});
