import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  formatPostBoutDeadline,
  formatPostBoutUnits,
  getPostBoutContextPath,
  getPostBoutReferences,
  getPostBoutRoundState,
  type PostBoutContext,
} from './post-bout-presentation';

const context: PostBoutContext = {
  role: 'SIGNAL',
  topic: {
    id: 'bout',
    title: 'Topic',
    summary: null,
    post: { id: 'topic-post', title: 'Topic', lang: 'ko' },
  },
  mission: {
    id: 'mission',
    title: 'Task',
    description: null,
    post: { id: 'mission-post', title: 'Task', lang: 'ko' },
  },
  season: { id: 'season', ordinal: 0, name: 'Season 0' },
  round: {
    id: 'round',
    title: 'Round',
    status: 'OPEN',
    submissionsCloseAt: '2026-10-20T14:59:00Z',
    budgetUnits: '1000000000',
    maxAwardUnits: '120000000',
    unitSymbol: 'R',
    unitDecimals: 6,
  },
  signalCount: null,
  evidenceCount: 2,
  contributionDelta: 'Compared two screens',
  references: [],
};

it('formats ledger amounts exactly beyond JavaScript number precision, retaining fractional units', () => {
  assert.equal(
    formatPostBoutUnits('9007199254740993000001', 6, 'R', 'en'),
    '9,007,199,254,740,993.000001 R',
  );
  assert.equal(
    formatPostBoutUnits('9'.repeat(78), 6, 'R', 'en'),
    '999,'.repeat(23) + '999.999999 R',
  );
  assert.equal(formatPostBoutUnits('1000000000', 6, 'R', 'ko'), '1,000 R');
  assert.equal(formatPostBoutUnits('120010000', 6, 'R', 'ja'), '120.01 R');
  assert.equal(formatPostBoutUnits('1', 6, 'R', 'ko'), '0.000001 R');
  assert.equal(formatPostBoutUnits('0', 6, 'R', 'en'), '0 R');
  assert.equal(formatPostBoutUnits('000123', 0, ' R ', 'en'), '123 R');
});

it('does not display malformed ledger values as a promised reward', () => {
  for (const amount of [null, undefined, '-100', 'NaN', '1.25', '1e12', '']) {
    assert.equal(formatPostBoutUnits(amount, 6, 'R', 'ko'), null);
  }
  for (const decimals of [-1, 1.5, 79]) {
    assert.equal(formatPostBoutUnits('1000', decimals, 'R', 'en'), null);
  }
  assert.equal(formatPostBoutUnits('1000', 6, '', 'en'), null);
});

it('closes an OPEN round exactly at the submission cutoff and distinguishes review and settlement', () => {
  const round = context.round!;
  const cutoff = Date.parse(round.submissionsCloseAt);
  assert.equal(getPostBoutRoundState(round, cutoff - 1), 'open');
  assert.equal(getPostBoutRoundState(round, cutoff), 'closed');
  for (const [status, expected] of [
    ['REVIEWING', 'reviewing'],
    ['FINALIZING', 'finalizing'],
    ['FINALIZED', 'closed'],
    ['CLOSED', 'closed'],
  ] as const) {
    assert.equal(getPostBoutRoundState({ ...round, status }, cutoff), expected);
  }
  assert.equal(getPostBoutRoundState(null, cutoff), null);
  assert.equal(
    getPostBoutRoundState({ ...round, submissionsCloseAt: 'bad-date' }, cutoff),
    null,
  );
});

it('keeps reference links neutral and preserves explicit topic/mission references and removes self and repeated references', () => {
  assert.equal(getPostBoutContextPath({ id: 'a/b c' }), '/posts/a%2Fb%20c');
  const references = [
    'current',
    'topic-post',
    'topic-post',
    'mission-post',
    'ref-two',
    'ref-three',
  ].map((id) => ({ id, title: id, previewText: null, lang: 'ko', author: null }));
  const original = JSON.stringify(references);
  assert.deepEqual(
    getPostBoutReferences({ ...context, references }, 'current').map(
      (reference) => reference.id,
    ),
    ['topic-post', 'mission-post'],
  );
  assert.equal(JSON.stringify(references), original);
});

it('formats the same explicit KST deadline for SSR in every supported UI language', () => {
  for (const language of ['en', 'ko', 'ja']) {
    const value = formatPostBoutDeadline('2026-10-20T14:59:00Z', language);
    assert.ok(value?.endsWith('23:59 KST'));
  }
  assert.equal(formatPostBoutDeadline('bad-date', 'ko'), null);
});
