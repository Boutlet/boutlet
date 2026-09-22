import numbro from 'numbro';

const COUNT_UNITS = {
  en: [
    { value: 1_000, suffix: 'k' },
    { value: 1_000_000, suffix: 'm' },
    { value: 1_000_000_000, suffix: 'b' },
    { value: 1_000_000_000_000, suffix: 't' },
  ],
  ja: [
    { value: 1_000, suffix: '千' },
    { value: 10_000, suffix: '万' },
    { value: 100_000_000, suffix: '億' },
    { value: 1_000_000_000_000, suffix: '兆' },
  ],
  ko: [
    { value: 1_000, suffix: '천' },
    { value: 10_000, suffix: '만' },
    { value: 100_000_000, suffix: '억' },
    { value: 1_000_000_000_000, suffix: '조' },
  ],
} as const;

const COMPACT_FORMAT: numbro.Format = {
  output: 'number',
  average: false,
  thousandSeparated: false,
  mantissa: 1,
  trimMantissa: true,
  optionalMantissa: true,
};

export function normalizeCount(value: number | null | undefined) {
  return Number.isFinite(value) && value! > 0 ? Math.floor(value!) : 0;
}

function formatScaledCount(count: number, divisor: number) {
  // Both supported locales use a decimal point. Never change numbro's shared
  // language during rendering: concurrent SSR requests can use different locales.
  const decimal = numbro.languageData().delimiters.decimal;
  return numbro(count).divide(divisor).format(COMPACT_FORMAT).replace(decimal, '.');
}

/** Numbro rounding with native Korean scales (천 / 만 / 억 / 조). */
export function formatCount(value: number | null | undefined, language = 'en') {
  const count = normalizeCount(value);
  if (count < 1_000) return String(count);

  // numbro's built-in Korean `average` scales by 1,000 (백만 / 십억),
  // so select the unit explicitly before letting numbro format the mantissa.
  const locale = language.toLowerCase().split('-')[0];
  const units = COUNT_UNITS[locale === 'ja' ? 'ja' : locale === 'ko' ? 'ko' : 'en'];
  let unitIndex = 0;
  while (unitIndex + 1 < units.length && count >= units[unitIndex + 1].value) {
    unitIndex += 1;
  }
  let unit = units[unitIndex];
  let number = formatScaledCount(count, unit.value);
  const nextUnit = units[unitIndex + 1];

  // Rounding 999.95k should yield 1m rather than 1000k.
  if (nextUnit && Number(number) >= nextUnit.value / unit.value) {
    unit = nextUnit;
    number = formatScaledCount(count, unit.value);
  }
  return `${number}${unit.suffix}`;
}

// Stable callbacks let memoized counters skip unrelated card renders.
const formatEnglishCount = (value: number) => formatCount(value, 'en');
const formatJapaneseCount = (value: number) => formatCount(value, 'ja');
const formatKoreanCount = (value: number) => formatCount(value, 'ko');

export function getCountFormatter(language: string) {
  const locale = language.toLowerCase().split('-')[0];
  if (locale === 'ja') return formatJapaneseCount;
  if (locale === 'ko') return formatKoreanCount;
  return formatEnglishCount;
}
