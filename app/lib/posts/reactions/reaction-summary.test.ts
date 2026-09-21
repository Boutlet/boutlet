import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ReactionKind } from '@prisma/client';

import { createUiTranslator } from '~/lib/i18n/translate';

import { REACTION_KINDS, REACTION_META } from './reaction-meta';
import {
  applyReactionSelection,
  getPostReactionSummary,
  isReactionSummary,
  type ReactionSummary,
} from './reaction-summary';

const empty = (): ReactionSummary => ({ total: 0, byKind: {}, myKinds: [] });

describe('post reaction summary', () => {
  it('provides 16 unique kinds with names and emoji, preserving original labels', () => {
    assert.equal(REACTION_KINDS.length, 16);
    assert.equal(new Set(REACTION_KINDS).size, 16);
    for (const kind of REACTION_KINDS) {
      assert.ok(REACTION_META[kind].emoji);
      assert.ok(REACTION_META[kind].label);
    }
    assert.equal(createUiTranslator('ko')(REACTION_META.LIKE.label), '마음에 들어요');
    assert.equal(createUiTranslator('en')(REACTION_META.LIKE.label), 'Like');
    assert.equal(createUiTranslator('ko')(REACTION_META.LOVE.label), '좋아요');
    assert.equal(REACTION_META.INSIGHTFUL.emoji, '💡');
  });

  it('accepts aggregate state and counts all reaction kinds, not unique people', () => {
    const summary: ReactionSummary = {
      total: 5,
      byKind: { INSIGHTFUL: 3, LIKE: 2 },
      myKinds: ['LIKE', 'INSIGHTFUL'],
    };
    assert.equal(isReactionSummary(summary), true);
    assert.equal(getPostReactionSummary({ reactionSummary: summary }), summary);
    assert.deepEqual(
      getPostReactionSummary(
        {
          reactions: [
            { userId: 'me', kind: 'INSIGHTFUL' },
            { userId: 'me', kind: 'LIKE' },
            { userId: 'other', kind: 'LIKE' },
          ],
        },
        'me',
      ),
      { total: 3, byKind: { INSIGHTFUL: 1, LIKE: 2 }, myKinds: ['LIKE', 'INSIGHTFUL'] },
    );
  });

  it('does not select somebody else’s reaction for an anonymous viewer', () => {
    const post = { reactions: [{ userId: 'other', kind: 'LIKE' as const }] };
    assert.deepEqual(getPostReactionSummary(post).myKinds, []);
    assert.deepEqual(getPostReactionSummary(post, 'me').myKinds, []);
    assert.deepEqual(getPostReactionSummary({}), empty());
    assert.deepEqual(
      getPostReactionSummary({ reactions: [{ kind: 'UNKNOWN' as ReactionKind }] }),
      empty(),
    );
  });

  it('applies selections immutably, idempotently and independently across kinds', () => {
    const initial = empty();
    const like = applyReactionSelection(initial, 'LIKE', true);
    assert.deepEqual(initial, empty());
    assert.deepEqual(like, { total: 1, byKind: { LIKE: 1 }, myKinds: ['LIKE'] });
    assert.equal(applyReactionSelection(like, 'LIKE', true), like);
    const two = applyReactionSelection(like, 'INSIGHTFUL', true);
    assert.deepEqual(two, {
      total: 2,
      byKind: { LIKE: 1, INSIGHTFUL: 1 },
      myKinds: ['LIKE', 'INSIGHTFUL'],
    });
    const cancelled = applyReactionSelection(two, 'LIKE', false);
    assert.deepEqual(cancelled, {
      total: 1,
      byKind: { INSIGHTFUL: 1 },
      myKinds: ['INSIGHTFUL'],
    });
    assert.equal(applyReactionSelection(cancelled, 'LIKE', false), cancelled);
    assert.deepEqual(applyReactionSelection(cancelled, 'INSIGHTFUL', false), empty());
  });

  it('removing my reaction retains other people’s counts', () => {
    const original: ReactionSummary = {
      total: 7,
      byKind: { LIKE: 5, LOVE: 2 },
      myKinds: ['LIKE'],
    };
    assert.deepEqual(applyReactionSelection(original, 'LIKE', false), {
      total: 6,
      byKind: { LIKE: 4, LOVE: 2 },
      myKinds: [],
    });
    assert.deepEqual(original, {
      total: 7,
      byKind: { LIKE: 5, LOVE: 2 },
      myKinds: ['LIKE'],
    });
  });

  it('rejects malformed or contradictory state before client caching', () => {
    for (const invalid of [
      null,
      [],
      {},
      { total: 1, byKind: {}, myKinds: [] },
      { total: 1, byKind: { UNKNOWN: 1 }, myKinds: [] },
      { total: -1, byKind: { LIKE: -1 }, myKinds: [] },
      { total: 1.5, byKind: { LIKE: 1.5 }, myKinds: [] },
      { total: Infinity, byKind: { LIKE: Infinity }, myKinds: [] },
      { total: 0, byKind: {}, myKinds: ['LIKE'] },
      { total: 1, byKind: { LIKE: 1 }, myKinds: ['LIKE', 'LIKE'] },
      { total: 1, byKind: { LIKE: 1 }, myKinds: ['UNKNOWN'] },
    ])
      assert.equal(isReactionSummary(invalid), false);
    assert.equal(isReactionSummary(empty()), true);
    assert.equal(isReactionSummary({ total: 0, byKind: { LIKE: 0 }, myKinds: [] }), true);
  });
});
