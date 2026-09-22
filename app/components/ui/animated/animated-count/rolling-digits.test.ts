import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatCount } from '~/lib/numbers/format-count';

import { getRollingCountParts } from './rolling-digits';

describe('rolling count digit planning', () => {
  it('carries upward through 9 to 10, including a newly appearing tens place', () => {
    assert.deepEqual(getRollingCountParts('9', '10', 1), [
      { text: '1', digits: ['0', '1'] },
      { text: '0', digits: ['9', '0'] },
    ]);
  });

  it('borrows downward through 10 to 9 without rolling the old tens place', () => {
    assert.deepEqual(getRollingCountParts('10', '9', -1), [
      { text: '9', digits: ['0', '9'] },
    ]);
  });

  it('uses the whole-count direction for a carry in an existing place', () => {
    assert.deepEqual(getRollingCountParts('19', '20', 1), [
      { text: '2', digits: ['1', '2'] },
      { text: '0', digits: ['9', '0'] },
    ]);
    assert.deepEqual(getRollingCountParts('109', '110', 1), [
      { text: '1' },
      { text: '1', digits: ['0', '1'] },
      { text: '0', digits: ['9', '0'] },
    ]);
    assert.deepEqual(getRollingCountParts('110', '109', -1), [
      { text: '1' },
      { text: '0', digits: ['1', '0'] },
      { text: '9', digits: ['0', '9'] },
    ]);
  });

  it('keeps compact units static while animating the changed decimal place', () => {
    assert.deepEqual(getRollingCountParts('2.4k', '2.5k', 1), [
      { text: '2' },
      { text: '.' },
      { text: '5', digits: ['4', '5'] },
      { text: 'k' },
    ]);
    assert.deepEqual(getRollingCountParts('2.9k', '3k', 1), [
      { text: '3', digits: ['2', '3'] },
      { text: 'k' },
    ]);
  });

  it('matches integer places from the right across grouping separators', () => {
    assert.deepEqual(getRollingCountParts('999', '1,000', 1), [
      { text: '1', digits: ['0', '1'] },
      { text: ',' },
      { text: '0', digits: ['9', '0'] },
      { text: '0', digits: ['9', '0'] },
      { text: '0', digits: ['9', '0'] },
    ]);
  });

  it('matches decimal places from the left and starts new places at zero', () => {
    assert.deepEqual(getRollingCountParts('1.2', '1.23', 1), [
      { text: '1' },
      { text: '.' },
      { text: '2' },
      { text: '3', digits: ['0', '1', '2', '3'] },
    ]);
    assert.deepEqual(getRollingCountParts('1.99', '2.01', 1), [
      { text: '2', digits: ['1', '2'] },
      { text: '.' },
      { text: '0', digits: ['9', '0'] },
      { text: '1', digits: ['9', '0', '1'] },
    ]);
  });

  it('bounds each digit to ten glyphs, stepping once in the requested direction', () => {
    for (const direction of [1, -1] as const) {
      for (let previous = 0; previous < 10; previous += 1) {
        for (let next = 0; next < 10; next += 1) {
          const [part] = getRollingCountParts(String(previous), String(next), direction);
          assert.equal(part.text, String(next));
          if (previous === next) {
            assert.equal(part.digits, undefined);
            continue;
          }
          assert.ok(part.digits);
          assert.equal(part.digits[0], String(previous));
          assert.equal(part.digits.at(-1), String(next));
          assert.ok(part.digits.length <= 10);
          for (let index = 1; index < part.digits.length; index += 1) {
            assert.equal(
              Number(part.digits[index]),
              (Number(part.digits[index - 1]) + direction + 10) % 10,
            );
          }
        }
      }
    }
    for (const part of getRollingCountParts('1', '999999999', 1)) {
      assert.ok(!part.digits || part.digits.length <= 10);
    }
  });

  it('settles immediately when a compact unit or another affix changes', () => {
    for (const [previous, next] of [
      ['999', '1k'],
      ['2k', '1m'],
      ['$1', '€2'],
      ['1%', '2‰'],
    ]) {
      assert.deepEqual(
        getRollingCountParts(previous, next, 1),
        Array.from(next, (text) => ({ text })),
      );
    }
  });

  it('keeps unchanged formatting and unsupported values static', () => {
    for (const [previous, next] of [
      ['2.4k', '2.4k'],
      ['', '42'],
      ['12', '—'],
      ['1e3', '2e3'],
    ]) {
      assert.deepEqual(
        getRollingCountParts(previous, next, 1),
        Array.from(next, (text) => ({ text })),
      );
    }
  });
});

it('animates only a changed displayed digit in localized compact counts', () => {
  for (const language of ['en', 'ja', 'ko']) {
    const before = formatCount(41_000, language);
    const unchanged = formatCount(41_001, language);
    assert.equal(before, unchanged);
    assert.ok(getRollingCountParts(before, unchanged, 1).every((part) => !part.digits));
  }
  assert.deepEqual(getRollingCountParts('4.1만', '4.2만', 1), [
    { text: '4' },
    { text: '.' },
    { text: '2', digits: ['1', '2'] },
    { text: '만' },
  ]);
  assert.deepEqual(getRollingCountParts('4.2만', '4.1만', -1), [
    { text: '4' },
    { text: '.' },
    { text: '1', digits: ['2', '1'] },
    { text: '만' },
  ]);
});
