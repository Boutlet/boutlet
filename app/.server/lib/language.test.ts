import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { PostLang } from '@prisma/client';
import ts from 'typescript';

import { detectPostLang, detectTextLang, Language } from './language';

const mixed = (en: number, ko: number, ja: number, zh: number) =>
  'a'.repeat(en) + '가'.repeat(ko) + 'あ'.repeat(ja) + '漢'.repeat(zh);

const samples = [
  '',
  ' 123, 🎉🚀! éçø Русский العربية',
  'New community contribution',
  '관심 있는 주제를 함께 알아가요',
  'みんなで新しい情報を探ります',
  '一起发现新的事物',
  'ㄱᄀ가 あアｱ 漢㐀豈 AaZz',
  mixed(32, 33, 20, 15),
  mixed(31, 32, 20, 17),
  mixed(50, 0, 15, 35),
  mixed(50, 0, 14, 36),
  mixed(50, 50, 0, 0),
  mixed(0, 50, 0, 50),
  mixed(0, 0, 50, 50),
  '한글 본문 https://example.com/long-english-path?campaign=weekly-newsletter',
  '한글 제목https://example.com/long-english-path',
  'https://example.com/한글/あいう/中文?source=english',
  "한글 본문 https://example.com/what's-new-in-a-very-long-english-title",
  '日本語の本文 www.example.com/long-english-path',
  '中文正文 //example.com/long-english-path',
];

describe('content language detection', () => {
  it('classifies prose without counting URL paths, queries or embed addresses', () => {
    const body = '오늘의 소식과 생각을 함께 나누어 보세요.';
    const expected = detectPostLang(body);
    for (const url of [
      'https://example.com/international/technology/long-english-path?campaign=weekly-newsletter',
      'HTTPS://EXAMPLE.COM/LONG-ENGLISH-PATH#section',
      'www.example.com/long-english-path',
      '//example.com/long-english-path',
      'https://x.com/some_english_handle/status/123456789',
      'https://example.com/한글/あいう/中文?source=english',
      "https://example.com/what's-new-in-a-very-long-english-title",
    ]) {
      assert.deepEqual(detectPostLang(`${body} ${url}`), expected, url);
    }
  });

  it('returns UNKNOWN when only URLs remain, including Unicode addresses', () => {
    const result = detectPostLang(
      'https://example.com/한국어/日本語/中文 www.example.com/news //x.com/english/status/123',
    );
    assert.equal(result.lang, PostLang.UNKNOWN);
    assert.equal(result.langDetails.total, 0);
    assert.equal(result.langDetails.reason, 'empty');
  });

  it('preserves real English prose while excluding the address letters', () => {
    const body = 'Share the latest community news.';
    assert.deepEqual(
      detectPostLang(`${body} https://example.com/한국어/日本語/中文`),
      detectPostLang(body),
    );
  });

  it('recognizes each supported script and preserves its character counts', () => {
    const cases = [
      ['AaZz', Language.EN, 4],
      ['가ㄱᄀ', Language.KO, 3],
      ['あアｱ', Language.JA, 3],
      ['漢㐀豈', Language.ZH, 3],
    ] as const;
    for (const [text, lang, total] of cases) {
      const result = detectTextLang(text);
      assert.equal(result.lang, lang);
      assert.equal(
        result.reason,
        lang === Language.KO || lang === Language.JA ? 'threshold' : 'majority',
      );
      assert.equal(result.total, total);
      assert.equal(result.counts[lang], total);
      assert.equal(result.ratios[lang], 1);
    }
  });

  it('ignores punctuation, numbers, emoji and scripts outside the Server heuristic', () => {
    const result = detectTextLang(samples[1]);
    assert.deepEqual(result, {
      lang: 'unknown',
      ratios: { en: 0, ko: 0, ja: 0, zh: 0 },
      counts: { en: 0, ko: 0, ja: 0, zh: 0 },
      total: 0,
      reason: 'empty',
    });
    assert.deepEqual(detectTextLang('가 123🎉!'), detectTextLang('가'));
  });

  it('preserves all counts and ratios in mixed content', () => {
    const result = detectTextLang('ㄱᄀ가 あアｱ 漢㐀豈 AaZz');
    assert.equal(result.total, 13);
    assert.deepEqual(result.counts, { en: 4, ko: 3, ja: 3, zh: 3 });
    assert.deepEqual(result.ratios, { en: 4 / 13, ko: 3 / 13, ja: 3 / 13, zh: 3 / 13 });
  });

  it('uses the top language at the same 33 percent fallback boundary', () => {
    const result = detectTextLang(mixed(32, 33, 20, 15));
    assert.equal(result.lang, Language.KO);
    assert.equal(result.ratios.ko, 0.33);
    assert.equal(result.reason, 'top');
  });

  it('returns unknown below the fallback threshold', () => {
    const result = detectTextLang(mixed(31, 32, 20, 17));
    assert.equal(result.lang, 'unknown');
    assert.equal(result.reason, 'below-threshold');
  });

  it('combines Kana and CJK when Kana reaches 15 percent', () => {
    const result = detectTextLang(mixed(50, 0, 15, 35));
    assert.equal(result.lang, Language.JA);
    assert.equal(result.reason, 'majority');
    assert.equal(result.ratios.ja, 0.15);
    assert.equal(result.ratios.zh, 0.35);
  });

  it('does not boost Japanese below its Kana threshold', () => {
    const result = detectTextLang(mixed(50, 0, 14, 36));
    assert.equal(result.lang, Language.EN);
    assert.equal(result.reason, 'top');
  });

  it('selects Korean when Korean and English are tied at 50 percent', () => {
    const result = detectTextLang(mixed(50, 50, 0, 0));
    assert.equal(result.lang, Language.KO);
    assert.equal(result.reason, 'threshold');
  });

  it('respects disabling the top-language fallback below the Korean and Japanese share', () => {
    const result = detectTextLang(mixed(40, 30, 15, 15), { allowTopFallback: false });
    assert.equal(result.lang, 'unknown');
    assert.equal(result.reason, 'below-threshold');
  });

  it('respects custom majority and top-ratio thresholds below the Korean and Japanese share', () => {
    const text = mixed(70, 30, 0, 0);
    assert.equal(detectTextLang(text, { majorityThreshold: 0.8 }).reason, 'top');
    assert.equal(
      detectTextLang(text, { majorityThreshold: 0.8, topMinRatio: 0.71 }).lang,
      'unknown',
    );
  });

  it('selects Korean or Japanese at 35 percent even when English is the majority', () => {
    assert.equal(detectTextLang('가'.repeat(35) + 'a'.repeat(65)).lang, Language.KO);
    assert.equal(detectTextLang('あ'.repeat(35) + 'a'.repeat(65)).lang, Language.JA);
    assert.equal(detectTextLang('가'.repeat(35) + 'a'.repeat(65)).reason, 'threshold');
    assert.equal(detectTextLang('가'.repeat(34) + 'a'.repeat(66)).lang, Language.EN);
    assert.equal(
      detectTextLang('가'.repeat(40) + 'あ'.repeat(45) + 'a'.repeat(15)).lang,
      Language.JA,
    );
    assert.equal(
      detectTextLang('가'.repeat(40) + 'あ'.repeat(40) + 'a'.repeat(20)).lang,
      Language.KO,
    );
  });

  it('uses fetched metadata only when the authored text has no detectable characters', () => {
    assert.equal(detectPostLang('오늘 이 글 한번 봐주세요.', 'OpenAI').lang, PostLang.KO);
    assert.equal(detectPostLang('', '기사 제목').lang, PostLang.KO);
    assert.equal(detectPostLang('   ', 'OpenAI releases a new model').lang, PostLang.EN);
    assert.equal(detectPostLang('', '').lang, PostLang.UNKNOWN);
  });

  it('maps supported detections to PostLang with the complete langDetails object', () => {
    for (const [text, expected] of [
      ['가', PostLang.KO],
      ['text', PostLang.EN],
      ['あ漢', PostLang.JA],
      ['漢字', PostLang.ZH],
      ['123🎉', PostLang.UNKNOWN],
    ] as const) {
      const result = detectPostLang(text);
      assert.equal(result.lang, expected);
      assert.deepEqual(result.langDetails, detectTextLang(text));
      assert.equal(
        JSON.parse(JSON.stringify(result.langDetails)).total,
        result.langDetails.total,
      );
    }
  });
});

// The repositories are siblings in local integration work; a standalone WebApp checkout
// keeps the deterministic contract tests above and skips only this optional parity check.
const serverLanguagePath = new URL(
  '../../../../server/src/lib/language.ts',
  import.meta.url,
);
it(
  'matches the actual Server detector for representative content and threshold variations',
  { skip: !existsSync(serverLanguagePath) },
  () => {
    const source = readFileSync(serverLanguagePath, 'utf8');
    const detectorSource =
      "import { PostLang } from '@prisma/client';\n" +
      source.slice(
        source.indexOf('export enum Language'),
        source.indexOf('// * language 검증'),
      ) +
      readFileSync(
        new URL('../../../../server/src/common/utils/language-text.ts', import.meta.url),
        'utf8',
      ) +
      '\n' +
      source.slice(source.indexOf('// * 언어 감지'));
    const module = {
      exports: {} as {
        detectPostLang: typeof detectPostLang;
        detectTextLang: typeof detectTextLang;
      },
    };
    new Function(
      'require',
      'module',
      'exports',
      ts.transpileModule(detectorSource, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
    )(
      (name: string) => {
        assert.equal(
          name,
          '@prisma/client',
          'No network or application service dependencies',
        );
        return { PostLang };
      },
      module,
      module.exports,
    );
    const options = [
      {},
      { allowTopFallback: false },
      { topMinRatio: 0.25 },
      { topMinRatio: 0.6, majorityThreshold: 0.7 },
    ];
    const generated = Array.from({ length: 64 }, (_, index) =>
      mixed((index * 17) % 73, (index * 23) % 71, (index * 7) % 37, (index * 11) % 41),
    );
    for (const text of [...samples, ...generated]) {
      assert.deepEqual(detectPostLang(text), module.exports.detectPostLang(text));
      for (const opts of options)
        assert.deepEqual(
          detectTextLang(text, opts),
          module.exports.detectTextLang(text, opts),
        );
    }
  },
);
