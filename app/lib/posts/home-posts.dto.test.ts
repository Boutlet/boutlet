import assert from 'node:assert/strict';
import { it } from 'node:test';

import { toHomePostsPage as toServerHomePostsPage } from '~/.server/services/posts/home-posts.dto';

import { toHomePostsPage } from './home-posts.dto';

it('preserves mixed latest feed entries and their V2 metadata through SSR serialization and the shared adapter', () => {
  const round = {
    id: 'round-1',
    title: 'First-use contributions',
    status: 'OPEN',
    submissionsCloseAt: '2026-10-31T14:59:00.000Z',
    budgetUnits: '900719925474099312345678',
    maxAwardUnits: '100000000000000000000',
    unitSymbol: 'R',
    unitDecimals: 18,
  };
  const topic = {
    id: 'bout-1',
    title: 'Compare first-use experiences',
    summary: 'Discover what helps new users.',
    publicationOrigin: 'PLATFORM_PREPARED',
    authorPresentation: 'NONE',
    post: { id: 'post-bout', title: 'Discover', lang: 'EN' },
  };
  const mission = {
    id: 'mission-1',
    title: 'Record a signing screen',
    description: 'Compare the permissions shown.',
    publicationOrigin: 'COMMUNITY_PROMOTED',
    authorPresentation: 'NONE',
    post: { id: 'post-mission', title: 'Request', lang: 'EN' },
  };
  const quote = {
    kind: 'MISSION',
    id: 'post-mission',
    title: mission.title,
    previewText: mission.description,
    lang: 'EN',
    publishedAt: new Date('2026-10-13T02:00:00.000Z'),
    authorPresentation: 'NONE',
    publicationOrigin: mission.publicationOrigin,
    author: null,
    thumbnail: null,
  };
  const baseContext = {
    topic,
    mission: null,
    season: { id: 'season-0', ordinal: 0, name: 'Season 0' },
    round,
    signalCount: 1,
    contributionDelta: null,
    evidenceCount: null,
    references: [],
  };
  const items = [
    {
      id: 'post-signal',
      type: 'ARTICLE',
      publishedAt: new Date('2026-10-13T04:00:00.000Z'),
      boutContext: {
        ...baseContext,
        role: 'SIGNAL',
        authorPresentation: 'PROFILE',
        mission,
        quote,
        round: null,
        evidenceCount: 2,
        contributionDelta: 'Compared two signing screens.',
      },
    },
    {
      id: 'post-ordinary',
      type: 'NOTE',
      publishedAt: new Date('2026-10-13T03:00:00.000Z'),
      boutContext: null,
    },
    {
      id: 'post-mission',
      type: 'NOTE',
      publishedAt: new Date('2026-10-13T02:00:00.000Z'),
      boutContext: {
        ...baseContext,
        role: 'MISSION',
        publicationOrigin: mission.publicationOrigin,
        authorPresentation: 'NONE',
        mission,
      },
    },
    {
      id: 'post-bout',
      type: 'ARTICLE',
      publishedAt: new Date('2026-10-13T01:00:00.000Z'),
      boutContext: {
        ...baseContext,
        role: 'BOUT',
        publicationOrigin: topic.publicationOrigin,
        authorPresentation: 'NONE',
      },
    },
  ];
  const cursor = 'latest+cursor/post=next';
  const serverPage = toServerHomePostsPage({ items, cursor, totalCount: 42 });
  const payload = JSON.parse(JSON.stringify({ items, cursor, totalCount: 42 }));
  const clientPage = toHomePostsPage(payload, serverPage.fetchedAt);

  assert.deepEqual(serverPage, clientPage);
  assert.deepEqual(serverPage.items, payload.items);
  assert.deepEqual(
    serverPage.items.map((post) => post.boutContext?.role ?? 'POST'),
    ['SIGNAL', 'POST', 'MISSION', 'BOUT'],
  );
  assert.equal(serverPage.items[0].boutContext?.quote?.id, mission.post.id);
  assert.equal(
    serverPage.items[0].boutContext?.quote?.publishedAt,
    '2026-10-13T02:00:00.000Z',
  );
  assert.equal(serverPage.items[2].boutContext?.round?.budgetUnits, round.budgetUnits);
  assert.equal(serverPage.nextCursor, cursor);
  assert.equal(serverPage.totalCount, 42);
});
