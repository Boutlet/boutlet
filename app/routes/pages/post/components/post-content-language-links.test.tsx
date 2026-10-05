import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UiLocaleProvider } from '~/lib/i18n';

import {
  PostContentLanguageLinks,
  type PostContentLanguageLinksProps,
} from './post-content-language-links';

const props: PostContentLanguageLinksProps = {
  postId: 'post',
  contentLanguage: 'en',
  availableLocales: ['ko', 'en', 'ja'],
};

function render(language: string, options: Partial<PostContentLanguageLinksProps> = {}) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/posts/post/en?ref=share#comments']}>
      <UiLocaleProvider language={language}>
        <PostContentLanguageLinks {...props} {...options} />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
}

test('content language links use actual translated post URLs independently of site UI language', () => {
  for (const [language, label] of [
    ['en', 'Post language'],
    ['ja', '本文の言語'],
    ['ko', '본문 언어'],
  ]) {
    const html = render(language);
    assert.match(html, new RegExp(`aria-label="${label}" lang="${language}"`));
    for (const locale of ['en', 'ja', 'ko']) {
      assert.match(html, new RegExp(`href="/posts/post/${locale}"`));
    }
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
    assert.match(html, /<a[^>]*lang="en"[^>]*aria-current="page"[^>]*>/);
    assert.match(html, />English<\/span>/);
    assert.match(html, />日本語<\/span>/);
    assert.match(html, />한국어<\/span>/);
    assert.doesNotMatch(html, /href="\/(?:en|ja|ko)"|ref=share|#comments/);
  }
});

test('textless or single-version posts do not reserve a language selector row', () => {
  for (const availableLocales of [[], ['ko'], ['en', 'en'], ['invalid', 'en']]) {
    assert.equal(render('ko', { availableLocales }), '');
  }
});

test('source languages are supported without producing neutral or invalid translation links', () => {
  const html = render('ko', {
    contentLanguage: 'ES',
    availableLocales: ['es', 'en', 'EN', 'invalid'],
  });
  assert.equal((html.match(/<a /g) ?? []).length, 2);
  assert.match(html, /href="\/posts\/post\/es"/);
  assert.match(html, /스페인어/);
  assert.match(html, /aria-current="page"/);
  assert.doesNotMatch(html, /href="\/posts\/post"|invalid/);
});
