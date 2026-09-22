import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import numbro from 'numbro';

import { formatCount, getCountFormatter } from './format-count';

describe('localized compact counts', () => {
  it('keeps small counts exact and starts English units at 1,000', () => {
    for (const [value, expected] of [
      [0, '0'],
      [1, '1'],
      [999, '999'],
      [1_000, '1k'],
      [1_049, '1k'],
      [1_050, '1.1k'],
      [1_100, '1.1k'],
      [4_000, '4k'],
      [41_000, '41k'],
      [1_234_567, '1.2m'],
      [1_234_567_890, '1.2b'],
      [1_234_567_890_123, '1.2t'],
    ] as const) {
      assert.equal(formatCount(value, 'en'), expected);
      assert.equal(formatCount(value, 'en-US'), expected);
    }
  });

  it('uses Korean ten-thousand scales after the first thousand unit', () => {
    for (const [value, expected] of [
      [0, '0'],
      [999, '999'],
      [1_000, '1천'],
      [1_100, '1.1천'],
      [4_000, '4천'],
      [10_000, '1만'],
      [41_000, '4.1만'],
      [1_234_567, '123.5만'],
      [123_456_789, '1.2억'],
      [1_234_567_890_123, '1.2조'],
    ] as const) {
      assert.equal(formatCount(value, 'ko'), expected);
      assert.equal(formatCount(value, 'ko-KR'), expected);
    }
  });

  it('uses Japanese ten-thousand scales and native unit labels', () => {
    for (const [value, expected] of [
      [999, '999'],
      [1_000, '1千'],
      [10_000, '1万'],
      [41_000, '4.1万'],
      [123_456_789, '1.2億'],
      [1_234_567_890_123, '1.2兆'],
    ] as const) {
      assert.equal(formatCount(value, 'ja'), expected);
      assert.equal(formatCount(value, 'ja-JP'), expected);
    }
  });

  it('promotes rounded values at unit boundaries and normalizes invalid counts', () => {
    assert.equal(formatCount(999_949, 'en'), '999.9k');
    assert.equal(formatCount(999_950, 'en'), '1m');
    assert.equal(formatCount(9_949, 'ko'), '9.9천');
    assert.equal(formatCount(9_950, 'ko'), '1만');
    assert.equal(formatCount(99_999_500, 'ko'), '1억');
    for (const value of [undefined, null, NaN, Infinity, -Infinity, -1]) {
      assert.equal(formatCount(value, 'en'), '0');
      assert.equal(formatCount(value, 'ko'), '0');
    }
    assert.equal(formatCount(18.9, 'en'), '18');
  });

  it('provides stable callbacks without changing numbro global locale or defaults', async () => {
    const language = numbro.language();
    const defaults = { ...numbro.defaultFormat() };
    const english = getCountFormatter('en');
    const japanese = getCountFormatter('ja');
    const korean = getCountFormatter('ko');
    assert.equal(getCountFormatter('en-US'), english);
    assert.equal(getCountFormatter('ja-JP'), japanese);
    assert.equal(getCountFormatter('ko-KR'), korean);
    assert.notEqual(english, korean);
    assert.notEqual(japanese, korean);
    const results = await Promise.all(
      Array.from({ length: 20 }, async (_, index) => {
        await Promise.resolve();
        return (index % 2 ? english : korean)(41_000);
      }),
    );
    assert.deepEqual(
      results,
      Array.from({ length: 20 }, (_, i) => (i % 2 ? '41k' : '4.1만')),
    );
    assert.equal(numbro.language(), language);
    assert.deepEqual(numbro.defaultFormat(), defaults);
  });
});
