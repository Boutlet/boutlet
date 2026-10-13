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
  withPostDetailReward,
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

it('shows card-style metadata, full representative content and one bottom quote for every role and format', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const)
    for (const role of ['bout', 'mission', 'signal'] as const) {
      const post = createPostCardFixture(role, type);
      const html = render(post);
      const order = [
        'post-bout-badges',
        'post-bout-header-actions',
        'post-item-header',
        'data-slot="post-document"',
        'data-slot="post-bout-context"',
        'data-post-actions-size="lg"',
      ].map((value) => html.indexOf(value));
      assert.ok(
        order.every(
          (position, index) => position >= 0 && (!index || position > order[index - 1]),
        ),
      );
      assert.equal((html.match(/data-slot="post-bout-quote"/g) ?? []).length, 1);
      assert.doesNotMatch(
        html,
        /post-detail-thread|post-detail-speaker-marker|post-detail-author-actions|grid-cols-/,
      );
      assert.ok(html.includes(post.previewText!));
    }
});

it('hides platform and promoted Bout/Mission speakers while keeping the role badge, amount and menu', () => {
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
      assert.match(html, /data-slot="post-feed-header" data-author-presentation="NONE"/);
      assert.doesNotMatch(
        html,
        /data-slot="avatar"|href="\/@(jin|boutlet)"|<time|post-detail-speaker-marker/,
      );
      assert.match(html, /data-presentation="badge"/);
      assert.match(html, /1,000 R|600 R/);
      assert.equal((html.match(/포스트 더 보기/g) ?? []).length, 1);
    }
});

it('retains visible Post speaker attribution after the badge/menu row, including Signal platform metadata', () => {
  for (const role of ['bout', 'mission', 'signal'] as const) {
    const fixture = createPostCardFixture(role, 'ARTICLE');
    const post = {
      ...fixture,
      boutContext: {
        ...fixture.boutContext!,
        ...(role === 'signal' && {
          authorPresentation: 'NONE' as const,
          publicationOrigin: 'PLATFORM_PREPARED' as const,
        }),
        quote: { ...fixture.boutContext!.quote!, author: null },
      },
    };
    const html = render(post);
    assert.equal((html.match(/data-slot="avatar"/g) ?? []).length, 1);
    assert.match(html, /data-author-presentation="PROFILE"/);
    assert.ok(html.includes(`href="/@${post.author!.handle}"`));
    const quoteStart = html.indexOf('data-slot="post-bout-context"');
    const header = html.slice(0, quoteStart);
    assert.ok(
      header.indexOf('post-bout-header-actions') < header.indexOf('post-item-header'),
    );
    assert.match(header, /<time/);
  }
});

it('keeps the direct Mission quote for its Signal and omits the participation entry for Signal', () => {
  const html = render(createPostCardFixture('signal', 'ARTICLE'));
  assert.match(html, /data-quote-kind="MISSION"/);
  assert.match(html, /href="\/posts\/bui-note-mission"/);
  assert.doesNotMatch(
    html,
    /href="\/posts\/bui-article-bout"|data-post-thread-trigger|post-detail-participation/,
  );
  assert.ok(
    html.indexOf('data-slot="post-document"') <
      html.indexOf('data-slot="post-bout-context"'),
  );
});

it('omits absent and self-quotes without leaving layout markers or hiding participation', () => {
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
        /post-detail-thread|post-bout-context|post-bout-quote|data-slot="avatar"|<time/,
      );
      assert.match(
        html,
        /post-bout-badges|post-detail-participation|data-post-thread-trigger/,
      );
      assert.ok(html.includes(post.title!));
      assert.ok(html.includes(post.previewText!));
    }
});

it('leaves ordinary detail content and attribution unchanged', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const fixture = createPostCardFixture('standard', type);
    const html = render(fixture);
    assert.equal(html, render({ ...fixture, boutContext: undefined }));
    assert.doesNotMatch(
      html,
      /post-detail-thread|post-feed-header|post-bout-|post-detail-participation|data-post-thread-trigger/,
    );
    assert.match(html, /data-slot="post-item-header"/);
  }
});

it('keeps full long documents and their own title without copying metadata or adding a duplicate heading', () => {
  const post = withPostCardLongBody(createPostCardFixture('mission', 'ARTICLE'));
  const html = render(post);
  assert.equal(html.split(post.title!).length - 1, 1);
  assert.ok(html.includes(post.previewText!));
  assert.doesNotMatch(html, /data-post-expand|post-representative-title/);
  assert.ok(
    html.indexOf(post.previewText!) < html.indexOf('data-slot="post-bout-context"'),
  );
});

it('keeps a representative ARTICLE title when its document has no title block', () => {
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

it('preserves reward conditions next to the amount and participation after the quote before activity', () => {
  for (const role of ['bout', 'mission'] as const) {
    const post = withPostDetailReward(createPostCardFixture(role, 'ARTICLE'));
    const html = render(post);
    const order = [
      'data-slot="post-document"',
      'data-slot="post-bout-context"',
      'data-slot="post-detail-participation"',
      'data-post-actions-size="lg"',
    ].map((value) => html.indexOf(value));
    assert.ok(
      order.every(
        (position, index) => position >= 0 && (!index || position > order[index - 1]),
      ),
    );
    assert.match(
      html,
      role === 'bout'
        ? /href="\/compose\/signal\?boutId=bui-topic"/
        : /href="\/compose\/signal\?boutId=bui-topic&amp;missionId=bui-mission"/,
    );
    if (role === 'bout') {
      assert.match(html, /data-slot="post-reward-conditions"/);
      assert.ok(
        html.indexOf('post-bout-bounty-amount') < html.indexOf('post-reward-conditions'),
      );
      assert.ok(
        html.indexOf('post-reward-conditions') < html.indexOf('post-bout-header-actions'),
      );
    }
  }
});
