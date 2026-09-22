import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToString } from 'react-dom/server';

import { loginCopy } from '~/components/domain/auth/login-copy';
import { PageSeo } from '~/components/page-seo';
import { Dialog, DialogCloseButton } from '~/components/ui/primitives/dialog';
import { getTimeAgo } from '~/lib/date';
import jaDate from '~/locales/ja/shared/date.json';

import { UiLocaleProvider, useUiLanguage, useUiTranslation } from './context';
import { createUiTranslator, uiLanguage, uiText } from './translate';

function Page() {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  return (
    <>
      <PageSeo
        title={ui('explore.explore_f1357')}
        description={ui('explore.trendingTopics_7c784')}
        locale={language}
      />
      <button aria-label={ui('posts.listView_e4a28')}>
        {ui('channels.newPostCount', { count: 3 })}
      </button>
      <Dialog>
        <DialogCloseButton />
      </Dialog>
    </>
  );
}
it('renders SEO, accessible labels, primitive defaults and counts in the request language', () => {
  const en = renderToString(
    <UiLocaleProvider language="en-US">
      <Page />
    </UiLocaleProvider>,
  );
  const ko = renderToString(
    <UiLocaleProvider language="ko-KR">
      <Page />
    </UiLocaleProvider>,
  );
  const ja = renderToString(
    <UiLocaleProvider language="ja-JP">
      <Page />
    </UiLocaleProvider>,
  );
  assert.ok(en.includes('<title>Explore</title>'));
  assert.match(en, /content="en_US"/);
  assert.match(en, /New posts: 3/);
  assert.match(en, /List view/);
  assert.match(en, />Close</);
  assert.doesNotMatch(en, /[가-힣]/);
  assert.ok(ko.includes('<title>탐색</title>'));
  assert.match(ko, /content="ko_KR"/);
  assert.match(ko, /새 글 3개/);
  assert.match(ko, />닫기</);
  assert.ok(
    ja.includes(`<title>${createUiTranslator('ja')('explore.explore_f1357')}</title>`),
  );
  assert.match(ja, /content="ja_JP"/);
  assert.match(ja, /[ぁ-んァ-ヶ一-龠]/u);
  assert.doesNotMatch(ja, /새 글|닫기/);
});
it('keeps parallel locale instances isolated and interpolates content only once', async () => {
  const en = createUiTranslator('en-US');
  const ja = createUiTranslator('ja-JP');
  const ko = createUiTranslator('ko-KR');
  const name = 'Jin {{count}}';
  const values = await Promise.all([
    Promise.resolve().then(() =>
      en('profile.profileDescription', { profile: `${name} (@jin)` }),
    ),
    Promise.resolve().then(() => ja('profile.profileDescription', { profile: name })),
    Promise.resolve().then(() => ko('profile.profileDescription', { profile: name })),
  ]);
  assert.equal(
    values[0],
    'Explore posts and ideas from Jin {{count}} (@jin) on Boutlet. Visit their profile and discover what they’re sharing.',
  );
  assert.equal(
    values[2],
    'Boutlet에서 Jin {{count}}님의 프로필과 공개 게시물을 살펴보고, 다양한 생각과 이야기를 만나보세요.',
  );
  assert.match(values[1], /Jin \{\{count\}\}/);
  assert.match(values[1], /[ぁ-んァ-ヶ一-龠]/u);
  assert.equal(uiText('shared.close', {}, 'en'), 'Close');
  assert.equal(uiText('shared.close', {}, 'ja'), ja('shared.close'));
  assert.equal(uiText('shared.close', {}, 'ko'), '닫기');
});
it('normalizes regional languages consistently for authentication and time labels', () => {
  assert.equal(uiLanguage('EN-us'), 'en');
  assert.equal(uiLanguage('ja-JP'), 'ja');
  assert.equal(uiLanguage('ko-KR'), 'ko');
  assert.equal(loginCopy('ko-KR').login, '로그인');
  assert.equal(loginCopy('en-US').login, 'Log in');
  assert.match(loginCopy('ja-JP').login, /[ぁ-んァ-ヶ一-龠]/u);
  assert.equal(getTimeAgo(new Date(), 'en-US'), 'just now');
  assert.equal(getTimeAgo(new Date(), 'ja-JP'), jaDate.past);
  assert.equal(getTimeAgo(new Date(), 'ko-KR'), '방금 전');
  const past = new Date(Date.now() - 2 * 60 * 60 * 1000);
  assert.equal(getTimeAgo(past, 'en-US'), '2 hours ago');
  assert.equal(getTimeAgo(past, 'ja-JP'), '2時間前');
  assert.equal(getTimeAgo(past, 'ko-KR'), '2시간 전');
});
