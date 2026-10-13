import assert from 'node:assert/strict';
import { it } from 'node:test';

import { clientDateLocale, formatClientDateTime } from './client-date-time';

it('keeps the selected UI language even when the first browser preference differs', () => {
  assert.equal(clientDateLocale('ko', ['en-GB', 'ja-JP']), 'ko');
  assert.equal(clientDateLocale('ja', ['en-US', 'ko-KR', 'ja-JP']), 'ja-JP');
  assert.equal(clientDateLocale('en', ['ja-JP', 'en-GB', 'en-US']), 'en-GB');
});

it('honors same-language browser regional preferences and ignores malformed preferences', () => {
  assert.equal(clientDateLocale('en', ['!!', 'en_GB', 'EN-gb', 'en-US']), 'en-GB');
  assert.equal(clientDateLocale('ko', ['not a locale', 'en-GB', 'ko-KR']), 'ko-KR');
  assert.equal(clientDateLocale('en', ['!!', 'en_GB']), 'en');
  assert.equal(clientDateLocale('ja', []), 'ja');
});

it('preserves an explicit selected region instead of adopting another browser region', () => {
  assert.equal(clientDateLocale('en-AU', ['en-GB', 'en-US']), 'en-AU');
  assert.equal(clientDateLocale('ko-KR', ['ko-KP']), 'ko-KR');
  assert.equal(clientDateLocale('en-GB', ['!!', 'en-US']), 'en-GB');
});

it('formats one UTC instant in the specified local zone, including the previous calendar day', () => {
  const instant = '2026-10-13T00:00:00.000Z';
  const seoul = formatClientDateTime(instant, 'en-GB', 'Asia/Seoul');
  const newYork = formatClientDateTime(instant, 'en-GB', 'America/New_York');
  assert.match(seoul, /13 Oct 2026.*09:00/);
  assert.match(newYork, /12 Oct 2026.*20:00/);
  assert.notEqual(seoul, newYork);
  assert.equal(
    seoul,
    new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Seoul',
    }).format(new Date(instant)),
  );
});

it('uses the selected language and regional hour convention without changing the instant', () => {
  const instant = '2026-10-13T00:00:00.000Z';
  for (const locale of ['ko-KR', 'ja-JP', 'en-GB', 'en-US']) {
    assert.equal(
      formatClientDateTime(instant, locale, 'Asia/Seoul'),
      new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Seoul',
      }).format(new Date(instant)),
    );
  }
  assert.match(formatClientDateTime(instant, 'en-GB', 'Asia/Seoul'), /09:00/);
  assert.match(formatClientDateTime(instant, 'en-US', 'Asia/Seoul'), /9:00\s*AM/);
});
