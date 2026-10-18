import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stripUrlsForLanguageDetection } from './language-text';

describe('stripUrlsForLanguageDetection', () => {
  it('removes complete URLs, query strings, fragments and Unicode paths', () => {
    for (const url of [
      'https://example.com/long-english-path?campaign=weekly-news#section',
      'HTTP://EXAMPLE.COM/NEWS',
      'www.example.com/news',
      '//cdn.example.com/images/file.jpg',
      'ftp://files.example.com/readme.txt',
      'https://예시.한국/한국어/日本語/中文?이름=값',
      "https://example.com/what's-new-in-a-long-english-title",
    ]) {
      assert.equal(stripUrlsForLanguageDetection(url).trim(), '', url);
    }
  });

  it('preserves body text before and after URLs and sentence punctuation', () => {
    const text = stripUrlsForLanguageDetection(
      '첫 문장 https://example.com/news 다음 문장 HTTPS://EXAMPLE.COM/NEWS。마지막 문장',
    );
    assert.equal(text.replace(/\s+/g, ' ').trim(), '첫 문장 다음 문장 。마지막 문장');
    assert.equal(
      stripUrlsForLanguageDetection('제목https://example.com/news').trim(),
      '제목',
    );
  });

  it('keeps real prose and Markdown labels', () => {
    const body = '한글 본문 English prose vue.js /relative/path';
    assert.equal(stripUrlsForLanguageDetection(body), body);
    assert.equal(
      stripUrlsForLanguageDetection('[관련 기사](https://example.com/news)').trim(),
      '[관련 기사](',
    );
  });
});
