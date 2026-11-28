const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const timePattern = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Calendar values are civil UTC dates, never dates in the browser's time zone. */
export function parseCalendarDate(value: string): Date | undefined {
  const match = datePattern.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]),
    month = Number(match[2]),
    day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(0, 0, 0, 0);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date
    : undefined;
}

export function formatCalendarDate(value: Date): string {
  return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : '';
}

export function readUtcDateTime(value: string) {
  const match =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.exec(
      value,
    );
  if (!match || !parseCalendarDate(match[1]) || !validTime(match[2])) return undefined;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return undefined;
  const iso = date.toISOString();
  return {
    date: iso.slice(0, 10),
    time: iso.slice(11, 19),
    milliseconds: date.getUTCMilliseconds(),
  };
}

function validTime(value: string) {
  const match = timePattern.exec(value);
  return match &&
    Number(match[1]) < 24 &&
    Number(match[2]) < 60 &&
    Number(match[3] ?? 0) < 60
    ? match
    : undefined;
}

export function combineUtcDateTime(
  dateValue: string,
  timeValue: string,
  milliseconds = 0,
): string {
  const date = parseCalendarDate(dateValue),
    time = validTime(timeValue);
  if (
    !date ||
    !time ||
    !Number.isInteger(milliseconds) ||
    milliseconds < 0 ||
    milliseconds > 999
  )
    return '';
  date.setUTCHours(Number(time[1]), Number(time[2]), Number(time[3] ?? 0), milliseconds);
  return date.toISOString();
}

/** Civil calendar controls use UTC dates as containers; only this boundary maps
 * them to an instant in the selected IANA zone. The default zone is UTC. */
export function readDateTimeInZone(value: string, timeZone = 'UTC') {
  const utc = readUtcDateTime(value);
  if (!utc || timeZone === 'UTC') return utc;
  const instant = new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA-u-ca-iso8601-nu-latn', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return {
    date: `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}:${part('second')}`,
    milliseconds: instant.getUTCMilliseconds(),
  };
}

export function combineDateTimeInZone(
  date: string,
  time: string,
  milliseconds = 0,
  timeZone = 'UTC',
  preferredValue?: string,
): string {
  const civil = combineUtcDateTime(date, time, milliseconds);
  if (!civil || timeZone === 'UTC') return civil;
  const target = Date.parse(civil);
  const offsets = new Set<number>();
  const offsetAt = (instant: number) => {
    const parts = readDateTimeInZone(new Date(instant).toISOString(), timeZone)!;
    return (
      Date.parse(combineUtcDateTime(parts.date, parts.time, parts.milliseconds)) - instant
    );
  };
  // Sample both sides of a DST transition, then round-trip every candidate. A
  // nonexistent local clock is rejected rather than silently shifted an hour.
  for (const hours of [-36, -12, 0, 12, 36])
    offsets.add(offsetAt(target + hours * 3_600_000));
  const candidates = [...offsets]
    .map((offset) => target - offset)
    .filter((instant) => {
      const parts = readDateTimeInZone(new Date(instant).toISOString(), timeZone)!;
      return (
        parts.date === date &&
        parts.time === readUtcDateTime(civil)!.time &&
        parts.milliseconds === milliseconds
      );
    })
    .sort((a, b) => a - b);
  if (!candidates.length) return '';
  // Preserve an existing occurrence during the repeated fall-back hour. A new
  // ambiguous clock consistently uses the earlier occurrence.
  const preferred =
    preferredValue && readUtcDateTime(preferredValue)
      ? offsetAt(Date.parse(preferredValue))
      : undefined;
  const chosen =
    preferred === undefined
      ? candidates[0]
      : (candidates.find((instant) => target - instant === preferred) ?? candidates[0]);
  return new Date(chosen).toISOString();
}
