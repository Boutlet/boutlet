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

function render(
  post: SafePost,
  language = 'ko',
  presentation: 'article' | 'feed' = 'article',
) {
  return renderToStaticMarkup(
    <UiLocaleProvider language={language}>
      <MemoryRouter>
        <PostDetailTranslationViewProvider postId={post.id}>
          <PostItem
            post={post}
            language={language}
            resources={postStoryResources}
            presentation={presentation}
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

it('renders the view icon and count only on the detail page, even for an expanded feed card', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const post = { ...createPostCardFixture('standard', type), viewCount: 4321 };
    const feed = render(post, 'ko', 'feed');
    assert.doesNotMatch(feed, /조회수|>4\.3천</);
    const detail = render(post);
    const views = detail.match(
      /<button[^>]*aria-label="조회수 4,321회"[^>]*>.*?<\/button>/s,
    )?.[0];
    assert.ok(views);
    assert.match(views, /<svg/);
    assert.match(views, />4\.3천</);
  }
});

it('connects one source quote to the card-style badge before attribution and full content for every role and format', () => {
  for (const type of ['NOTE', 'ARTICLE'] as const)
    for (const role of ['bout', 'mission', 'signal'] as const) {
      const post = createPostCardFixture(role, type);
      const html = render(post);
      const order = [
        'data-slot="post-detail-reference"',
        'data-slot="post-detail-thread-line"',
        'post-bout-badges',
        'post-bout-header-actions',
        'post-item-header',
        'data-slot="post-document"',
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
        /post-bout-context|post-detail-speaker-marker|post-detail-author-actions|grid-cols-/,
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
        html.slice(0, html.indexOf('data-slot="post-document"')),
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
    const header = html.slice(
      html.indexOf('data-slot="post-feed-header"'),
      html.indexOf('data-slot="post-document"'),
    );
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
  assert.doesNotMatch(html, /href="\/posts\/bui-article-bout"|post-detail-participation/);
  assert.ok(
    html.indexOf('data-slot="post-detail-reference"') <
      html.indexOf('data-slot="post-document"'),
  );
});

it('omits absent and self-quotes without a connector while retaining the badge and participation', () => {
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
        html.slice(0, html.indexOf('data-slot="post-document"')),
        /post-detail-thread-line|post-detail-reference|post-bout-context|post-bout-quote|data-slot="avatar"|<time/,
      );
      for (const marker of [
        'post-detail-thread-header',
        'post-bout-badges',
        'post-detail-participation',
        'data-post-thread-trigger',
      ])
        assert.ok(html.includes(marker));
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
      /post-detail-thread|post-feed-header|post-bout-|post-detail-participation/,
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
    html.indexOf('data-slot="post-detail-reference"') < html.indexOf(post.previewText!),
  );
});

it('does not repeat a Bout or Mission title already shown by a lower document heading', () => {
  for (const presentation of ['article', 'feed'] as const) {
    for (const variant of ['bout', 'mission'] as const) {
      const fixture = createPostCardFixture(variant, 'ARTICLE');
      const document = fixture.document.structure as unknown as PostDocumentV1;
      const post = {
        ...fixture,
        document: {
          ...fixture.document,
          structure: {
            ...document,
            blocks: document.blocks.map((block) =>
              block.type === 'heading' ? { ...block, level: 2 } : block,
            ),
          },
        },
      } as unknown as SafePost;
      const html = render(post, 'ko', presentation);
      assert.doesNotMatch(html, /data-slot="post-representative-title"/);
      assert.equal(html.split(post.title!).length - 1, presentation === 'feed' ? 2 : 1);
    }
  }
});

it('keeps the representative title when a lower heading is a different section', () => {
  const fixture = createPostCardFixture('bout', 'ARTICLE');
  const document = fixture.document.structure as unknown as PostDocumentV1;
  const post = {
    ...fixture,
    document: {
      ...fixture.document,
      structure: {
        ...document,
        blocks: document.blocks.map((block) =>
          block.type === 'heading'
            ? { ...block, level: 2, content: [{ type: 'text', text: '다른 소제목' }] }
            : block,
        ),
      },
    },
  } as unknown as SafePost;
  for (const presentation of ['article', 'feed'] as const) {
    const html = render(post, 'ko', presentation);
    assert.match(html, /data-slot="post-representative-title"/);
    assert.match(html, /다른 소제목/);
    assert.equal(html.split(post.title!).length - 1, presentation === 'feed' ? 2 : 1);
  }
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

it('groups the reward guide with participation after the body and keeps it out of the header', () => {
  for (const role of ['bout', 'mission'] as const) {
    const post = withPostDetailReward(createPostCardFixture(role, 'ARTICLE'));
    const html = render(post);
    const order = [
      'data-slot="post-detail-reference"',
      'post-bout-badges',
      'data-slot="post-document"',
      'data-slot="post-detail-participation"',
      'data-slot="post-reward-conditions"',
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
    const header = html.slice(0, html.indexOf('data-slot="post-document"'));
    assert.doesNotMatch(header, /post-reward-conditions|보상 안내/);
    assert.equal((html.match(/data-slot="post-reward-conditions"/g) ?? []).length, 1);
    const participation = html.slice(
      html.indexOf('data-slot="post-detail-participation"'),
      html.indexOf('data-post-actions-size="lg"'),
    );
    assert.ok(
      participation.indexOf('참여글 작성') < participation.indexOf('참여·보상 안내'),
    );
  }
});

it('explains closed rewards before an enabled participation action for both Bout and Mission', () => {
  for (const role of ['bout', 'mission'] as const) {
    const post = withPostDetailReward(createPostCardFixture(role, 'ARTICLE'));
    post.boutContext!.round!.status = 'CLOSED';
    const html = render(post);
    assert.match(html, /보상 제출은 마감됐어요/);
    assert.match(html, /참여글은 계속 작성할 수 있어요/);
    assert.match(
      html,
      /지금 새로 제출하는 참여글은 이번 모집의 보상 대상에 포함되지 않아요/,
    );
    const notice = html.indexOf('data-slot="reward-submission-closed-notice"');
    assert.ok(notice > html.indexOf('data-slot="post-document"'));
    assert.ok(notice < html.indexOf('참여글 작성', notice));
    assert.match(html, /href="\/compose\/signal\?boutId=bui-topic/);
    assert.match(html, /data-slot="post-reward-conditions"/);
    assert.doesNotMatch(render(post, 'ko', 'feed'), /reward-submission-closed-notice/);
  }
});

it('never announces a reward deadline for a source with no public recruitment', () => {
  const post = createPostCardFixture('bout', 'NOTE');
  post.boutContext!.round = null;
  const html = render(post);
  assert.doesNotMatch(html, /reward-submission-closed-notice/);
  assert.match(html, /href="\/compose\/signal\?boutId=bui-topic/);
});

it('shows an ordinary quote once in the same detail thread as Signal without a participation badge', () => {
  const reference = createPostCardFixture('signal', 'NOTE').boutContext!.quote!;
  for (const type of ['NOTE', 'ARTICLE'] as const) {
    const fixture = createPostCardFixture('standard', type);
    const html = render({ ...fixture, originalPostId: reference.id, quote: reference });
    const order = [
      'post-detail-reference',
      'post-detail-thread-line',
      'post-item-header',
      'data-slot="post-document"',
    ].map((text) => html.indexOf(text));
    assert.ok(
      order.every(
        (position, index) => position >= 0 && (!index || position > order[index - 1]),
      ),
    );
    assert.equal((html.match(/data-slot="post-bout-quote"/g) ?? []).length, 1);
    assert.doesNotMatch(html, /post-bout-badges|post-detail-participation/);
    assert.match(html, /data-post-thread-trigger/);
    for (const quote of [null, { ...reference, id: fixture.id }]) {
      const hidden = render({ ...fixture, quote });
      assert.doesNotMatch(hidden, /post-detail-reference|post-detail-thread-line/);
    }
  }
});
