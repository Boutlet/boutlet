import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { detectTextLang } from './lang-utils';

describe('browser language detection ignores URLs', () => {
  it('retains the language and character counts of prose with external URLs', () => {
    for (const body of [
      '한국어 본문입니다',
      'English body text',
      'これは日本語です',
      '中文正文',
    ]) {
      assert.deepEqual(
        detectTextLang(
          `${body} https://example.com/international/long-english-path?source=weekly-news`,
        ),
        detectTextLang(body),
      );
    }
  });

  it('returns unknown for URL-only content', () => {
    const result = detectTextLang('https://example.com/한국어/日本語/中文');
    assert.equal(result.lang, 'unknown');
    assert.equal(result.total, 0);
  });
});
