import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { UiLocaleProvider } from '~/lib/i18n';
import type { PostBoutContext } from '~/lib/posts/post-bout-presentation';

import { PostItemHeader } from './post-item-header';

const topic = {
  id: 'topic',
  title: 'A shared topic',
  summary: null,
  post: null,
};
const context = {
  role: 'BOUT',
  topic,
  mission: null,
  season: null,
  round: null,
  quote: null,
  signalCount: null,
  evidenceCount: null,
  contributionDelta: null,
  references: [],
} as PostBoutContext;
const post = {
  author: { displayName: 'Public writer', handle: 'writer', currentAvatar: null },
  channel: { name: 'Web3 community', i18n: null },
  publishedAt: '2026-10-11T01:00:00Z',
} as unknown as SafePost;
function render(boutContext?: PostBoutContext | null) {
  return renderToStaticMarkup(
    <UiLocaleProvider language="en">
      <MemoryRouter>
        <PostItemHeader
          post={{ ...post, boutContext }}
          language="en"
          actions={<button type="button">Independent action</button>}
        />
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('hides platform and promoted profiles without hiding the channel, time or actions', () => {
  for (const role of ['BOUT', 'MISSION'] as const)
    for (const publicationOrigin of [
      'PLATFORM_PREPARED',
      'COMMUNITY_PROMOTED',
    ] as const) {
      const html = render({
        ...context,
        role,
        publicationOrigin,
        authorPresentation: 'NONE',
      });
      assert.match(html, /data-author-presentation="NONE"/);
      assert.doesNotMatch(
        html,
        /data-slot="avatar"|Public writer|@writer|href="\/@writer"/,
      );
      assert.match(html, /Web3 community/);
      assert.match(
        html,
        /<time[^>]*dateTime="2026-10-11T01:00:00Z"|<time[^>]*datetime="2026-10-11T01:00:00Z"/,
      );
      assert.match(html, /Independent action/);
    }
});

it('keeps profile attribution for user-created publications, ordinary Posts and Signals', () => {
  for (const boutContext of [
    undefined,
    null,
    { ...context, publicationOrigin: 'USER_CREATED' as const },
    { ...context, role: 'MISSION' as const, publicationOrigin: 'USER_CREATED' as const },
    { ...context, role: 'SIGNAL' as const, authorPresentation: 'NONE' as const },
  ]) {
    const html = render(boutContext);
    assert.match(html, /data-author-presentation="PROFILE"/);
    assert.match(html, /data-slot="avatar"/);
    assert.match(html, /Public writer/);
    assert.match(html, /href="\/@writer"/);
    assert.match(html, /@writer/);
  }
});

it('fails closed for legacy platform publications even without display metadata', () => {
  assert.doesNotMatch(render(context), /data-slot="avatar"|Public writer|@writer/);
});
