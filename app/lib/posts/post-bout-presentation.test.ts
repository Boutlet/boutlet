import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { SafePost } from '~/common/types/data.types';

import {
  getPostBoutBody,
  getPostBoutContextPath,
  getPostBoutQuote,
  getPostBoutRoundState,
  type PostBoutContext,
} from './post-bout-presentation';

const context: PostBoutContext = {
  role: 'BOUT',
  topic: {
    id: 'bout',
    title: 'Topic metadata',
    summary: 'Topic summary',
    lang: 'ko',
    post: { id: 'root-post', title: 'Original post title', lang: 'ja' },
  },
  mission: null,
  season: { id: 'season', ordinal: 0, name: 'Season 0' },
  round: {
    id: 'round',
    title: 'Round',
    status: 'OPEN',
    submissionsCloseAt: '2026-10-20T14:59:00Z',
    budgetUnits: '1000000000',
    maxAwardUnits: '120000000',
    unitSymbol: 'R',
    unitDecimals: 6,
  },
  signalCount: null,
  evidenceCount: 2,
  contributionDelta: 'Compared two screens',
  references: [],
};
const post = {
  id: 'root-post',
  title: 'Original post title',
  previewText: 'Original post preview',
  lang: 'ja',
  publishedAt: '2026-10-11T01:00:00Z',
  author: {
    displayName: 'Original writer',
    handle: 'writer',
    currentAvatar: { renderCache: { derivatives: { md: { url: '/avatar.jpg' } } } },
  },
  thumbnailFileId: 'cover',
  thumbnailFile: { renderCache: { version: 1, preview: { url: '/old-cover.jpg' } } },
  boutContext: context,
} as unknown as SafePost;

it('keeps Bout metadata separate from its root Post and does not mutate either', () => {
  const original = JSON.stringify(post);
  assert.deepEqual(getPostBoutBody(post), {
    title: 'Topic metadata',
    summary: 'Topic summary',
    lang: 'ko',
  });
  const quote = getPostBoutQuote(post);
  assert.equal(quote?.kind, 'POST');
  assert.equal(quote?.id, 'root-post');
  assert.equal(quote?.title, post.title);
  assert.equal(quote?.previewText, post.previewText);
  assert.equal(quote?.author?.displayName, 'Original writer');
  assert.equal(quote?.author?.avatarUrl, '/avatar.jpg');
  assert.equal(quote?.lang, 'ja');
  assert.equal(JSON.stringify(post), original);
});

it('uses the hydrated quote author and media without falling back to current-post metadata', () => {
  const source = {
    kind: 'BOUT' as const,
    id: 'another-root',
    title: 'Linked Bout',
    previewText: 'Linked Bout summary',
    lang: 'ko',
    publishedAt: null,
    author: { displayName: 'Source writer', handle: 'source', avatarUrl: null },
    thumbnail: null,
  };
  const signal = {
    ...post,
    boutContext: { ...context, role: 'SIGNAL' as const, quote: source },
  };
  assert.equal(getPostBoutQuote(signal), source);
  assert.equal(getPostBoutBody(signal), null);
});

it('uses only topic metadata and a neutral root Post link for legacy Mission and Signal cards', () => {
  for (const role of ['MISSION', 'SIGNAL'] as const) {
    const quote = getPostBoutQuote({
      ...post,
      id: 'child',
      boutContext: { ...context, role },
    });
    assert.equal(quote?.kind, 'BOUT');
    assert.equal(quote?.id, 'root-post');
    assert.equal(quote?.title, context.topic.title);
    assert.equal(quote?.previewText, context.topic.summary);
    assert.equal(quote?.author, null);
    assert.equal(quote?.thumbnail, null);
  }
  assert.equal(getPostBoutContextPath({ id: 'a/b c' }), '/posts/a%2Fb%20c');
});

it('does not resurrect access-filtered original text or media when quote is explicitly null', () => {
  assert.equal(
    getPostBoutQuote({ ...post, boutContext: { ...context, quote: null } }),
    null,
  );
  const signal = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'SIGNAL', quote: null },
  });
  assert.equal(signal?.id, null);
  assert.equal(signal?.title, context.topic.title);
  assert.equal(signal?.author, null);
  assert.equal(signal?.thumbnail, null);
  assert.equal(getPostBoutQuote({ ...post, boutContext: null }), null);
});

it('avoids fabricating a linked root Post and preserves ordinary content when Bout copy is empty', () => {
  assert.equal(
    getPostBoutQuote({
      ...post,
      boutContext: { ...context, topic: { ...context.topic, post: null } },
    }),
    null,
  );
  const missingCopy = {
    ...post,
    boutContext: { ...context, topic: { ...context.topic, title: ' ', summary: null } },
  };
  assert.equal(getPostBoutBody(missingCopy), null);
  assert.equal(getPostBoutQuote(missingCopy), null);
  const topicOnly = getPostBoutQuote({
    ...post,
    boutContext: { ...context, role: 'MISSION', topic: { ...context.topic, post: null } },
  });
  assert.equal(topicOnly?.id, null);
  assert.equal(topicOnly?.kind, 'BOUT');
});

it('uses refreshed legacy thumbnails but never treats a video URL or blocked image as a thumbnail', () => {
  const refreshed = {
    cover: {
      id: 'cover',
      mimeType: 'image/jpeg',
      publicUrl: null,
      renderCache: { preview: { url: '/fresh-cover.jpg' } },
    },
  };
  assert.equal(getPostBoutQuote(post, refreshed)?.thumbnail?.url, '/fresh-cover.jpg');
  const video = {
    ...post,
    thumbnailFile: {
      renderCache: {
        version: 1,
        original: { url: '/original.mp4', mimeType: 'video/mp4' },
      },
    },
  } as SafePost;
  assert.equal(getPostBoutQuote(video)?.thumbnail, null);
  const withPoster = {
    ...video,
    thumbnailFile: {
      renderCache: {
        ...video.thumbnailFile?.renderCache,
        preview: { url: '/poster.jpg' },
      },
    },
  } as SafePost;
  assert.equal(getPostBoutQuote(withPoster)?.thumbnail?.url, '/poster.jpg');
  const blocked = {
    ...post,
    thumbnailFile: { ...post.thumbnailFile, nsfwStatus: 'BLOCKED' },
  } as SafePost;
  assert.equal(getPostBoutQuote(blocked)?.thumbnail, null);
});

it('closes an OPEN round at the cutoff and distinguishes review and settlement', () => {
  const round = context.round!;
  const cutoff = Date.parse(round.submissionsCloseAt);
  assert.equal(getPostBoutRoundState(round, cutoff - 1), 'open');
  assert.equal(getPostBoutRoundState(round, cutoff), 'closed');
  for (const [status, expected] of [
    ['REVIEWING', 'reviewing'],
    ['FINALIZING', 'finalizing'],
    ['FINALIZED', 'closed'],
    ['CLOSED', 'closed'],
  ] as const)
    assert.equal(getPostBoutRoundState({ ...round, status }, cutoff), expected);
  assert.equal(getPostBoutRoundState(null, cutoff), null);
  assert.equal(
    getPostBoutRoundState({ ...round, submissionsCloseAt: 'bad-date' }, cutoff),
    null,
  );
});
