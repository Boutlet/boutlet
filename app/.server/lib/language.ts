import { PostLang } from '@prisma/client';

import { stripUrlsForLanguageDetection } from '~/common/utils/language-text';

/** Content detection mirrors Server src/lib/language.ts; request preferences are separate. */
export enum Language {
  EN = 'en',
  KO = 'ko',
  JA = 'ja',
  ZH = 'zh',
}

// * 언어 감지
type DetectedLang = Language | 'unknown';

type LangStats = Record<Language, number>;

type DetectLangResult = {
  lang: DetectedLang;
  ratios: Record<Language, number>;
  counts: LangStats;
  total: number;
  reason: 'majority' | 'threshold' | 'top' | 'empty' | 'below-threshold';
};

type DetectLangOptions = {
  majorityThreshold?: number;
  allowTopFallback?: boolean;
  topMinRatio?: number;
};

const DEFAULT_TOP_MIN_RATIO = 0.33;
// English is commonly mixed into Korean and Japanese prose, so either script
// can be the primary language once it reaches this share. When both qualify,
// the higher ratio wins. An exact tie keeps Korean, which is listed first.
const CJK_PRIMARY_MIN_RATIO = 0.35;

const isAsciiLetter = (cp: number) =>
  (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a);

const isHangul = (cp: number) =>
  (cp >= 0xac00 && cp <= 0xd7a3) ||
  (cp >= 0x1100 && cp <= 0x11ff) ||
  (cp >= 0x3130 && cp <= 0x318f);

const isJapaneseKana = (cp: number) =>
  (cp >= 0x3040 && cp <= 0x309f) ||
  (cp >= 0x30a0 && cp <= 0x30ff) ||
  (cp >= 0xff66 && cp <= 0xff9d);

const isCjkIdeograph = (cp: number) =>
  (cp >= 0x4e00 && cp <= 0x9fff) ||
  (cp >= 0x3400 && cp <= 0x4dbf) ||
  (cp >= 0xf900 && cp <= 0xfaff);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const detectTextLang = (
  input: string,
  opts: DetectLangOptions = {},
): DetectLangResult => {
  const majorityThreshold = opts.majorityThreshold ?? 0.5;
  const allowTopFallback = opts.allowTopFallback ?? true;
  const topMinRatio = opts.topMinRatio ?? DEFAULT_TOP_MIN_RATIO;

  const counts: LangStats = { en: 0, ko: 0, ja: 0, zh: 0 };
  let total = 0;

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
      counts.zh += 1;
      total += 1;
      continue;
    }
    if (isAsciiLetter(cp)) {
      counts.en += 1;
      total += 1;
      continue;
    }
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

  const cjkPrimary = (
    [
      [Language.KO, ratios.ko],
      [Language.JA, ratios.ja],
    ] as Array<[Language.KO | Language.JA, number]>
  ).filter((entry) => entry[1] >= CJK_PRIMARY_MIN_RATIO);
  if (cjkPrimary.length > 0) {
    cjkPrimary.sort((a, b) => b[1] - a[1]);
    return {
      lang: cjkPrimary[0][0],
      ratios,
      counts,
      total,
      reason: 'threshold',
    };
  }

  const jaBoosted = ratios.ja >= 0.15 && ratios.ja + ratios.zh >= majorityThreshold;
  if (jaBoosted) {
    return { lang: Language.JA, ratios, counts, total, reason: 'majority' };
  }

  for (const lang of [Language.KO, Language.EN, Language.JA, Language.ZH] as const) {
    if (ratios[lang] > majorityThreshold) {
      return { lang, ratios, counts, total, reason: 'majority' };
    }
  }

  const entries = Object.entries(ratios) as Array<[Language, number]>;
  entries.sort((a, b) => b[1] - a[1]);
  const [topLang, topRatio] = entries[0];

  if (allowTopFallback && topRatio >= topMinRatio) {
    return { lang: topLang, ratios, counts, total, reason: 'top' };
  }

  return { lang: 'unknown', ratios, counts, total, reason: 'below-threshold' };
};

export function detectPostLang(contentText: string, fetchedMetadataText = '') {
  let result = detectTextLang(contentText);
  if (result.reason === 'empty' && fetchedMetadataText.trim()) {
    const fetched = detectTextLang(fetchedMetadataText);
    if (fetched.lang !== 'unknown') result = fetched;
  }

  const postLang =
    result.lang === 'ko'
      ? PostLang.KO
      : result.lang === 'en'
        ? PostLang.EN
        : result.lang === 'ja'
          ? PostLang.JA
          : result.lang === 'zh'
            ? PostLang.ZH
            : PostLang.UNKNOWN;

  return {
    lang: postLang,
    langDetails: result,
  };
}
