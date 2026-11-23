import assert from 'node:assert/strict';
import { test } from 'node:test';

import { registrationCopy } from './registration-copy';
import {
  INTRODUCTION_MAX_BYTES,
  type IntroductionBlocks,
  introductionIssue,
  isDraftIntroduction,
} from './registration-introduction';

const paragraph = (id: string, text = 'Service description') => ({
  id,
  type: 'paragraph',
  props: {},
  content: [{ type: 'text', text, styles: {} }],
  children: [],
});
const ko = registrationCopy('ko');

test('allows meaningful content and unchanged source versions; empty new introductions stay on the editor step', () => {
  assert.equal(introductionIssue(null, true, 'ko'), null);
  assert.equal(introductionIssue(null, false, 'ko'), ko.missingIntroduction);
  const blocks = [paragraph('intro')];
  assert.ok(isDraftIntroduction(blocks));
  assert.equal(introductionIssue(blocks, false, 'ko'), null);
  const empty = [paragraph('empty', '   ')];
  assert.ok(isDraftIntroduction(empty));
  assert.equal(introductionIssue(empty, true, 'ko'), ko.missingIntroduction);
});

test('checks the persisted block allowlist recursively and rejects duplicate IDs', () => {
  for (const type of ['cryptoTicker', 'paywall', 'paidService', 'unexpected']) {
    const blocks = [
      { ...paragraph('intro'), children: [{ ...paragraph('widget'), type }] },
    ];
    assert.equal(isDraftIntroduction(blocks), false);
  }
  assert.equal(isDraftIntroduction([paragraph('intro'), paragraph('intro')]), false);
  assert.equal(
    isDraftIntroduction(Array.from({ length: 513 }, (_, i) => paragraph(String(i)))),
    false,
  );
});

test('the byte limit also applies to multibyte localized content', () => {
  const blocks = [
    paragraph('long', '한'.repeat(Math.ceil(INTRODUCTION_MAX_BYTES / 3))),
  ] as IntroductionBlocks;
  assert.equal(introductionIssue(blocks, false, 'ko'), ko.introductionTooLarge);
});
