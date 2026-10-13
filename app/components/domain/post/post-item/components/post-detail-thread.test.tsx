import assert from 'node:assert/strict';
import { it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { UiLocaleProvider } from '~/lib/i18n';
import {
  createPostCardFixture,
  POST_STORY_SNAPSHOT_AT,
  postStoryResources,
  withPostCardLongBody,
} from '~/routes/dev/boutlet-ui/stories/post/post-card-fixtures';
import { PostDetailTranslationViewProvider } from '~/stores/post-detail-translation-view';

import PostItem from '../post-item';

function render(post: SafePost, language = 'ko') {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostDetailTranslationViewProvider postId={post.id}>
          <PostItem
            post={post}
            language={language}
            resources={postStoryResources}
            presentation="article"
            seoSnapshotAt={POST_STORY_SNAPSHOT_AT}
            refreshFiles={async () => {}}
            expanded
            onExpandedChange={() => {}}
          />
        </PostDetailTranslationViewProvider>
      </MemoryRouter>
    </UiLocaleProvider>,
  );
}

it('places one compact source above the representative body for every role and Post format', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const)
    for (const role of ['bout', 'mission', 'signal'] as const) {
      const post = createPostCardFixture(role, type);
      const html = render(post);
      const source = html.indexOf('data-slot="post-detail-reference"');
      const speaker = html.indexOf('data-slot="post-detail-speaker-marker"');
      const body = html.indexOf('data-slot="post-document"');
      const actions = html.indexOf('data-post-actions-size="lg"');
      assert.ok(source >= 0 && source < speaker && speaker < body && body < actions);
      assert.equal((html.match(/data-slot="post-bout-quote"/g) ?? []).length, 1);
      assert.match(html, /data-slot="post-detail-thread-line"/);
      assert.match(html, /data-slot="post-bout-badges"/);
      assert.match(
        html,
        role === 'bout'
          ? /data-slot="post-bout-header-actions"/
          : /data-slot="post-detail-author-actions"/,
      );
      assert.doesNotMatch(html, /data-slot="post-bout-context"|line-clamp-7/);
      assert.ok(html.includes(post.previewText!));
    }
});

it('keeps platform attribution hidden and ends the rail at a role marker without a timestamp', () => {
  for (const role of ['bout', 'mission'] as const)
    for (const origin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const) {
      const fixture = createPostCardFixture(role, 'ARTICLE', 'OPEN', origin, origin);
      const post = {
        ...fixture,
        boutContext: {
          ...fixture.boutContext!,
          quote: { ...fixture.boutContext!.quote!, author: null, publishedAt: null },
        },
      };
      const html = render(post);
      assert.match(
        html,
        /data-slot="post-detail-speaker-marker" data-author-presentation="NONE"/,
      );
      assert.doesNotMatch(html, /data-slot="avatar"|href="\/@(jin|boutlet)"|<time/);
      assert.match(html, /1,000 R|600 R/);
      assert.equal((html.match(/더 보기/g) ?? []).length, 1);
    }
});

it('renders one current avatar while retaining the ordinary detail profile and timestamp', () => {
  for (const role of ['bout', 'mission', 'signal'] as const) {
    const fixture = createPostCardFixture(
      role,
      'ARTICLE',
      'OPEN',
      'USER_CREATED',
      'PLATFORM_PREPARED',
    );
    const post = {
      ...fixture,
      boutContext: {
        ...fixture.boutContext!,
        quote: { ...fixture.boutContext!.quote!, author: null },
      },
    };
    const html = render(post);
    assert.equal((html.match(/data-slot="avatar"/g) ?? []).length, 1);
    assert.match(
      html,
      /data-slot="post-detail-speaker-marker" data-author-presentation="PROFILE"/,
    );
    assert.ok(html.includes(`href="/@${post.author!.handle}"`));
    const header = html.slice(
      html.indexOf('data-slot="post-detail-header"'),
      html.indexOf('data-slot="post-detail-thread-body"'),
    );
    assert.ok(header.indexOf('post-item-header') < header.indexOf('post-bout-badges'));
    if (role !== 'bout') {
      assert.ok(
        header.indexOf('post-bout-role-label') <
          header.indexOf(`>${post.author!.displayName}</a>`),
      );
      assert.match(header, /data-slot="post-detail-author-actions"/);
      assert.doesNotMatch(header, /post-bout-header-actions/);
    }
    assert.match(header, /<time/);
  }
});

it('a Mission Signal quotes its Mission directly and never synthesizes a second Bout reference', () => {
  const post = createPostCardFixture('signal', 'ARTICLE');
  const html = render(post);
  assert.match(html, /data-quote-kind="MISSION"/);
  assert.match(html, /href="\/posts\/bui-note-mission"/);
  assert.doesNotMatch(html, /href="\/posts\/bui-article-bout"|data-post-thread-trigger/);
  assert.ok(html.indexOf('참여 요청') < html.indexOf('post-detail-thread-body'));
});

it('omits the whole reference and rail when there is no quote, including self-quotes', () => {
  for (const quoteMode of ['absent', 'self'] as const)
    for (const role of ['bout', 'mission'] as const) {
      const fixture = createPostCardFixture(role, 'ARTICLE', 'OPEN', 'PLATFORM_PREPARED');
      const post = {
        ...fixture,
        boutContext: {
          ...fixture.boutContext!,
          quote:
            quoteMode === 'absent'
              ? null
              : { ...fixture.boutContext!.quote!, id: fixture.id },
        },
      };
      const html = render(post);
      assert.doesNotMatch(
        html,
        /post-detail-thread|post-detail-reference|post-bout-quote|data-slot="avatar"|<time/,
      );
      assert.match(html, /post-detail-header|post-bout-badges/);
      assert.match(html, /data-post-thread-trigger/);
      assert.ok(html.includes(post.title!));
      assert.ok(html.includes(post.previewText!));
    }
});

it('does not change ordinary detail posts or create role or thread decorations', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const fixture = createPostCardFixture('standard', type);
    const html = render(fixture);
    assert.equal(html, render({ ...fixture, boutContext: undefined }));
    assert.doesNotMatch(
      html,
      /post-detail-thread|post-detail-header|post-bout-|data-post-thread-trigger/,
    );
    assert.match(html, /data-slot="post-item-header"/);
  }
});

it('keeps full long documents and existing title blocks without duplicating the representative title', () => {
  const post = withPostCardLongBody(createPostCardFixture('mission', 'ARTICLE'));
  const html = render(post);
  assert.equal(html.split(post.title!).length - 1, 1);
  assert.ok(html.includes(post.previewText!));
  assert.doesNotMatch(html, /data-post-expand|post-representative-title/);
});

it('renders an ARTICLE role title when the representative document has no title block', () => {
  const fixture = createPostCardFixture('bout', 'ARTICLE');
  const document = fixture.document.structure as unknown as PostDocumentV1;
  const post = {
    ...fixture,
    document: {
      ...fixture.document,
      structure: {
        ...document,
        blocks: document.blocks.filter((block) => block.type !== 'heading'),
      },
    },
  } as unknown as SafePost;
  const html = render(post);
  assert.match(html, /data-slot="post-representative-title"/);
  assert.equal(html.split(post.title!).length - 1, 1);
});

it('keeps full-width documents and uses role badges only in visible Mission and Signal author blocks', () => {
  for (const role of ['bout', 'mission', 'signal'] as const) {
    const post = createPostCardFixture(role, 'ARTICLE');
    const html = render(post);
    assert.match(html, /<\/section><div data-slot="post-detail-thread-body"/);
    const headerStart = html.indexOf('data-slot="post-detail-header"');
    const bodyStart = html.indexOf('data-slot="post-detail-thread-body"');
    assert.ok(
      headerStart < bodyStart && bodyStart < html.indexOf('data-slot="post-document"'),
    );
    const header = html.slice(headerStart, bodyStart);
    const roleLabel = header.match(
      /<span data-slot="post-bout-role-label"[^>]*>[\s\S]*?<\/span>/,
    )?.[0];
    assert.ok(roleLabel);
    if (role === 'bout') {
      assert.match(roleLabel, /data-presentation="text"/);
      assert.doesNotMatch(roleLabel, /<svg|bg-brand-soft|ring-brand-border/);
    } else {
      assert.match(roleLabel, /data-presentation="badge"/);
      assert.match(roleLabel, /<svg/);
    }
    const quoteRole = html.match(
      /<span data-slot="post-bout-quote-role"[^>]*>[\s\S]*?<\/span>/,
    )?.[0];
    if (post.boutContext!.quote!.kind !== 'POST') {
      assert.ok(quoteRole);
      assert.match(quoteRole, /<svg/);
    }
    assert.match(html, /post-detail-thread-line/);
    assert.match(
      header,
      role === 'bout' ? /post-bout-header-actions/ : /post-detail-author-actions/,
    );
    if (role !== 'signal') assert.match(header, /post-bout-bounty-amount/);
  }
});

it('connects a full-width Mission or Signal quote card directly to the current header without a top marker', () => {
  for (const role of ['mission', 'signal'] as const)
    for (const type of ['NOTE', 'ARTICLE'] as const) {
      const post = createPostCardFixture(role, type);
      const html = render(post);
      const thread = html.slice(
        html.indexOf('data-slot="post-detail-thread"'),
        html.indexOf('data-slot="post-detail-thread-body"'),
      );
      assert.match(
        thread,
        /data-slot="post-detail-thread"[^>]*><div data-slot="post-detail-reference"/,
      );
      assert.doesNotMatch(thread, /grid-cols-/);
      assert.equal((thread.match(/post-detail-thread-line/g) ?? []).length, 1);
      assert.equal((thread.match(/post-detail-author-actions/g) ?? []).length, 1);
      assert.ok(
        thread.indexOf('post-detail-reference') <
          thread.indexOf('post-detail-thread-current'),
      );
      assert.ok(
        thread.indexOf('post-detail-thread-current') < thread.indexOf('post-item-header'),
      );
    }
});

it('uses only a round Mission marker and text row for a speakerless Mission, with or without a source', () => {
  for (const publicationOrigin of ['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED'] as const)
    for (const hasQuote of [true, false]) {
      const post = createPostCardFixture(
        'mission',
        'ARTICLE',
        'OPEN',
        publicationOrigin,
        publicationOrigin,
      );
      if (!hasQuote) post.boutContext!.quote = null;
      const html = render(post);
      const header = html.slice(
        html.indexOf('data-slot="post-detail-header"'),
        html.indexOf('data-slot="post-document"'),
      );
      const roleLabel = header.match(
        /<span data-slot="post-bout-role-label"[^>]*>[\s\S]*?<\/span>/,
      )?.[0];
      assert.ok(roleLabel);
      assert.match(roleLabel, /data-presentation="text"/);
      assert.doesNotMatch(roleLabel, /<svg/);
      assert.match(header, /post-detail-speaker-marker/);
      assert.match(header, /<svg/);
      assert.match(header, /post-bout-header-actions/);
      assert.doesNotMatch(
        header,
        /post-item-header|data-slot="avatar"|<time|href="\/@boutlet"/,
      );
      assert.equal((html.match(/포스트 더 보기/g) ?? []).length, 1);
      if (!hasQuote)
        assert.doesNotMatch(html, /post-detail-thread-line|post-detail-reference/);
    }
});
