import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ReactionKind } from '@prisma/client';

import { REACTION_KINDS } from '~/lib/posts/reactions/reaction-meta';

import { formatPostCount, getTopPostReactions } from './post-item-stats';

const reactions = (...kinds: ReactionKind[]) => kinds.map((kind) => ({ kind }));

describe('post footer statistics', () => {
  it('aggregates kinds before selecting the three most frequent reactions', () => {
    const source = reactions(
      'LOVE',
      'FIRE',
      'LIKE',
      'WOW',
      'FIRE',
      'LIKE',
      'FIRE',
      'LOVE',
      'FIRE',
    );
    assert.deepEqual(
      getTopPostReactions(source).map(({ kind, count }) => ({ kind, count })),
      [
        { kind: 'FIRE', count: 4 },
        { kind: 'LIKE', count: 2 },
        { kind: 'LOVE', count: 2 },
      ],
    );
    assert.deepEqual(
      getTopPostReactions(source),
      getTopPostReactions([...source].reverse()),
    );
  });

  it('does not invent a representative reaction for empty or unknown data', () => {
    assert.deepEqual(getTopPostReactions([]), []);
    assert.deepEqual(getTopPostReactions(undefined), []);
    assert.deepEqual(getTopPostReactions([{ kind: 'FUTURE_KIND' as ReactionKind }]), []);
  });

  it('supports every existing ReactionKind including WOW', () => {
    for (const kind of REACTION_KINDS) {
      const [result] = getTopPostReactions(reactions(kind));
      assert.equal(result.kind, kind);
      assert.ok(result.emoji);
    }
  });

  it('uses compact summary counts for all 16 kinds and keeps stable top-three ties', () => {
    assert.deepEqual(
      getTopPostReactions({
        total: 17,
        byKind: { INSIGHTFUL: 8, THINKING: 4, LIKE: 4, CONFUSED: 1 },
        myKinds: ['INSIGHTFUL'],
      }).map(({ kind, count }) => ({ kind, count })),
      [
        { kind: 'INSIGHTFUL', count: 8 },
        { kind: 'LIKE', count: 4 },
        { kind: 'THINKING', count: 4 },
      ],
    );
  });

  it('uses compact counts without hiding zero or rendering invalid values', () => {
    assert.equal(formatPostCount(0), '0');
    assert.equal(formatPostCount(18), '18');
    assert.equal(formatPostCount(2400), '2.4k');
    assert.equal(formatPostCount(1_000_000), '1m');
    assert.equal(formatPostCount(undefined), '0');
    assert.equal(formatPostCount(NaN), '0');
    assert.equal(formatPostCount(-1), '0');
  });
});
