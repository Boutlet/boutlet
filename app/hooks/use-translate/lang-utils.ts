import { stripUrlsForLanguageDetection } from '~/common/utils/language-text';

// app/lib/i18n/detectTextLang.ts
export type SupportedLang = 'en' | 'ko' | 'ja' | 'zh';
export type DetectedLang = SupportedLang | 'unknown';

export type LangStats = Record<SupportedLang, number>;

export type DetectLangResult = {
  lang: DetectedLang;
  // 0~1 비율
  ratios: Record<SupportedLang, number>;
  // 카운트 (디버깅/분석용)
  counts: LangStats;
  // 분석에 사용된 “의미 문자” 총합
  total: number;
  // 과반 임계치 통과 여부 등 판단 근거
  reason: 'majority' | 'top' | 'empty' | 'below-threshold';
};

const isAsciiLetter = (cp: number) =>
  (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a);

// 한글: Hangul Syllables + Jamo(대부분 Syllables면 충분하지만 넓게 잡음)
const isHangul = (cp: number) =>
  (cp >= 0xac00 && cp <= 0xd7a3) || // Hangul Syllables
  (cp >= 0x1100 && cp <= 0x11ff) || // Hangul Jamo
  (cp >= 0x3130 && cp <= 0x318f); // Hangul Compatibility Jamo

// 일본어: Hiragana + Katakana + Halfwidth Katakana
const isJapaneseKana = (cp: number) =>
  (cp >= 0x3040 && cp <= 0x309f) || // Hiragana
  (cp >= 0x30a0 && cp <= 0x30ff) || // Katakana
  (cp >= 0xff66 && cp <= 0xff9d); // Halfwidth Katakana

// 한자(CJK Unified Ideographs + Ext A + 일부 호환)
const isCjkIdeograph = (cp: number) =>
  (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified Ideographs
  (cp >= 0x3400 && cp <= 0x4dbf) || // Ext A
  (cp >= 0xf900 && cp <= 0xfaff); // CJK Compatibility Ideographs

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export type DetectLangOptions = {
  /** 과반 판단 기준 (기본 0.5) */
  majorityThreshold?: number;
  /** 과반이 없을 때도 최다 언어를 반환할지 (기본 true) */
  allowTopFallback?: boolean;
  /** 최다 언어 fallback을 허용할 때 최소 비율 (기본 0.35) */
  topMinRatio?: number;
};

export const detectTextLang = (
  input: string,
  opts: DetectLangOptions = {},
): DetectLangResult => {
  const majorityThreshold = opts.majorityThreshold ?? 0.5;
  const allowTopFallback = opts.allowTopFallback ?? true;
  const topMinRatio = opts.topMinRatio ?? 0.35;

  const counts: LangStats = { en: 0, ko: 0, ja: 0, zh: 0 };
  let total = 0;

  // for..of 는 코드포인트 단위(서로게이트 안전)
  for (const ch of stripUrlsForLanguageDetection(input)) {
    const cp = ch.codePointAt(0)!;

    if (isHangul(cp)) {
      counts.ko += 1;
      total += 1;
      continue;
    }
    if (isJapaneseKana(cp)) {
      counts.ja += 1;
      total += 1;
      continue;
    }
    if (isCjkIdeograph(cp)) {
      // 한자는 JA/ZH 모두에 등장 -> 여기선 zh로 카운트(정책 선택)
      // 일본어 판정 정확도를 높이려면 "Kana가 있으면 ja 우선"을 아래에서 적용.
      counts.zh += 1;
      total += 1;
      continue;
    }
    if (isAsciiLetter(cp)) {
      counts.en += 1;
      total += 1;
      continue;
    }

    // 숫자/기호/공백/이모지 등은 total에 포함하지 않음
  }

  if (total === 0) {
    return {
      lang: 'unknown',
      ratios: { en: 0, ko: 0, ja: 0, zh: 0 },
      counts,
      total,
      reason: 'empty',
    };
  }

  const ratios = {
    en: clamp01(counts.en / total),
    ko: clamp01(counts.ko / total),
    ja: clamp01(counts.ja / total),
    zh: clamp01(counts.zh / total),
  };

  // 일본어는 Kana(히라/가타카나)가 특징적.
  // Kana 비율이 일정 이상이면, 한자(zh로 카운트된 것)가 섞여도 일본어로 간주하는 보정이 유용.
  // (원하면 임계값 조정)
  const jaBoosted = ratios.ja >= 0.15 && ratios.ja + ratios.zh >= majorityThreshold;

  if (jaBoosted) {
    return { lang: 'ja', ratios, counts, total, reason: 'majority' };
  }

  // 과반 판정
  for (const lang of ['ko', 'en', 'ja', 'zh'] as const) {
    if (ratios[lang] > majorityThreshold) {
      return { lang, ratios, counts, total, reason: 'majority' };
    }
  }

  // 과반이 없으면 최다 언어 선택(옵션)
  const entries = Object.entries(ratios) as Array<[SupportedLang, number]>;
  entries.sort((a, b) => b[1] - a[1]);
  const [topLang, topRatio] = entries[0];

  if (allowTopFallback && topRatio >= topMinRatio) {
    return { lang: topLang, ratios, counts, total, reason: 'top' };
  }

  return { lang: 'unknown', ratios, counts, total, reason: 'below-threshold' };
};
