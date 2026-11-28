import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  combineDateTimeInZone,
  combineUtcDateTime,
  formatCalendarDate,
  parseCalendarDate,
  readDateTimeInZone,
  readUtcDateTime,
} from './date-picker-value';

it('rejects impossible calendar dates rather than normalizing into the next month', () => {
  for (const value of [
    '',
    '2026-02-29',
    '2026-02-31',
    '2026-13-01',
    '2026-10-00',
    '2026-1-1',
  ])
    assert.equal(parseCalendarDate(value), undefined);
  assert.equal(formatCalendarDate(parseCalendarDate('2028-02-29')!), '2028-02-29');
  assert.equal(formatCalendarDate(parseCalendarDate('0099-01-01')!), '0099-01-01');
});

it('uses the chosen IANA zone and preserves seconds/milliseconds while keeping UTC as the default', () => {
  const value = '2026-11-02T00:12:34.567Z';
  assert.deepEqual(readDateTimeInZone(value, 'Asia/Seoul'), {
    date: '2026-11-02',
    time: '09:12:34',
    milliseconds: 567,
  });
  assert.equal(combineDateTimeInZone('2026-11-02', '09:12:34', 567, 'Asia/Seoul'), value);
  assert.equal(
    combineDateTimeInZone('2026-11-02', '09:12:34', 567),
    '2026-11-02T09:12:34.567Z',
  );
  assert.equal(readDateTimeInZone('', 'Asia/Seoul'), undefined);
});

it('rejects nonexistent DST clocks and preserves the selected occurrence of repeated clocks', () => {
  assert.equal(combineDateTimeInZone('2026-03-08', '02:30', 0, 'America/New_York'), '');
  assert.equal(
    combineDateTimeInZone('2026-11-01', '01:30', 0, 'America/New_York'),
    '2026-11-01T05:30:00.000Z',
  );
  assert.equal(
    combineDateTimeInZone(
      '2026-11-01',
      '01:31',
      0,
      'America/New_York',
      '2026-11-01T06:30:00Z',
    ),
    '2026-11-01T06:31:00.000Z',
  );
  assert.equal(
    combineDateTimeInZone('2026-10-04', '02:15', 0, 'Australia/Lord_Howe'),
    '',
  );
  assert.equal(combineDateTimeInZone('2026-11-02', '', 0, 'Asia/Seoul'), '');
});
it('reads UTC dates and preserves seconds and milliseconds across a calendar change', () => {
  const parts = readUtcDateTime('2026-10-10T23:45:12.345Z')!;
  assert.deepEqual(parts, { date: '2026-10-10', time: '23:45:12', milliseconds: 345 });
  assert.equal(
    combineUtcDateTime('2026-10-11', parts.time, parts.milliseconds),
    '2026-10-11T23:45:12.345Z',
  );
  assert.equal(
    combineUtcDateTime(parts.date, '01:02:03', parts.milliseconds),
    '2026-10-10T01:02:03.345Z',
  );
});
it('normalizes an explicit offset into UTC and never uses browser-local date setters', () => {
  assert.deepEqual(readUtcDateTime('2026-10-11T01:30:15+09:00'), {
    date: '2026-10-10',
    time: '16:30:15',
    milliseconds: 0,
  });
  assert.equal(combineUtcDateTime('2026-10-11', '01:30'), '2026-10-11T01:30:00.000Z');
});
it('keeps incomplete clocks and invalid ISO inputs out of the submitted value', () => {
  for (const time of ['', '1:02', '24:00', '23:60', '12:12:60'])
    assert.equal(combineUtcDateTime('2026-10-11', time), '');
  for (const value of [
    '',
    'invalid',
    '2026-02-30T01:00:00Z',
    '2026-10-11T24:00:00Z',
    '2026-10-11',
  ])
    assert.equal(readUtcDateTime(value), undefined);
  assert.equal(combineUtcDateTime('2026-02-29', '12:00'), '');
});
