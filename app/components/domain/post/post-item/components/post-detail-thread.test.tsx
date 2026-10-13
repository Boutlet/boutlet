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
      assert.match(html, /data-slot="post-bout-header-actions"/);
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

it('renders the current speaker avatar once in the rail and preserves profile and time', () => {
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

it('keeps the entire document outside the thread columns and removes duplicated role decorations', () => {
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
    assert.match(roleLabel, /data-presentation="text"/);
    assert.doesNotMatch(
      roleLabel,
      /<svg|bg-brand-soft|bg-neutral-soft|ring-brand-border|rounded-md/,
    );
    const quoteRole = html.match(
      /<span data-slot="post-bout-quote-role"[^>]*>[\s\S]*?<\/span>/,
    )?.[0];
    if (post.boutContext!.quote!.kind !== 'POST') {
      assert.ok(quoteRole);
      assert.doesNotMatch(quoteRole, /<svg/);
    }
    assert.match(html, /post-detail-thread-line/);
    assert.match(header, /post-bout-header-actions/);
    if (role !== 'signal') assert.match(header, /post-bout-bounty-amount/);
  }
});
