import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import { UserProfileHeader } from '~/components/domain/user/user-profile-header';
import type { PublicUserProfile } from '~/lib/users/user-profile.types';

import { ComposePostButton } from './compose-post-button';

it('renders real compose links and passes the channel slug to the route', () => {
  for (const channelSlug of [undefined, 'crypto-research']) {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ComposePostButton channelSlug={channelSlug} />
      </MemoryRouter>,
    );
    assert.match(html, /<a /);
    assert.ok(
      html.includes(
        channelSlug ? 'href="/compose?channelSlug=crypto-research"' : 'href="/compose"',
      ),
    );
    assert.match(html, /글쓰기/);
    assert.match(html, /<svg/);
  }
});

it('shows write before edit only on the editable profile header', () => {
  const profile = {
    id: 'viewer',
    displayName: 'Jin',
    handle: 'jin',
    currentAvatar: null,
  } as PublicUserProfile;
  const render = (own: boolean) =>
    renderToStaticMarkup(
      <MemoryRouter>
        <UserProfileHeader
          profile={profile}
          onEdit={own ? () => {} : undefined}
          moreMenu={<button aria-label="마이페이지 더 보기">...</button>}
        />
      </MemoryRouter>,
    );
  const own = render(true);
  assert.ok(own.indexOf('글쓰기') < own.indexOf('프로필 수정'));
  assert.match(own, /href="\/compose"/);
  assert.ok(own.indexOf('프로필 수정') < own.indexOf('마이페이지 더 보기'));
  const other = render(false);
  assert.doesNotMatch(other, /글쓰기|프로필 수정|마이페이지 더 보기/);
});
