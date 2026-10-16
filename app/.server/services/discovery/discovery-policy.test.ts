import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DiscoveryPostsArgs } from './discovery.types';
import { discoveryAccessWhere } from './discovery-policy';

/** Evaluate only the Prisma operators emitted by this access contract; never write fixtures to a DB. */
function matches(value: any, filter: any): boolean {
  if (filter === null) return value == null;
  if (filter instanceof Date) return Number(value) === Number(filter);
  if (typeof filter !== 'object') return value === filter;
  return Object.entries(filter).every(([key, condition]: [string, any]) => {
    if (key === 'AND')
      return (Array.isArray(condition) ? condition : [condition]).every((part: any) =>
        matches(value, part),
      );
    if (key === 'OR') return condition.some((part: any) => matches(value, part));
    if (key === 'NOT')
      return !(Array.isArray(condition) ? condition : [condition]).some((part: any) =>
        matches(value, part),
      );
    if (key === 'is')
      return condition === null
        ? value == null
        : value != null && matches(value, condition);
    if (key === 'isNot') return !matches(value, { is: condition });
    if (key === 'some')
      return Array.isArray(value) && value.some((item) => matches(item, condition));
    if (key === 'none')
      return !Array.isArray(value) || !value.some((item) => matches(item, condition));
    if (key === 'in') return condition.includes(value);
    if (key === 'notIn') return !condition.includes(value);
    if (key === 'not') return !matches(value, condition);
    if (key === 'lte') return value != null && Number(value) <= Number(condition);
    if (key === 'gt') return value != null && value > condition;
    if (key === 'gte') return value != null && value >= condition;
    return matches(value?.[key], condition);
  });
}
const past = new Date('2020-01-01');
const future = new Date('2999-01-01');
function post(changes: any = {}) {
  return {
    id: 'post',
    type: 'NOTE',
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    publishedAt: past,
    deletedAt: null,
    accessMode: 'FREE',
    document: {},
    paywalls: [],
    authorId: 'author',
    author: { isActive: true, deletedAt: null, blockedBy: [] },
    channelId: null,
    channel: null,
    boutRoot: null,
    mission: null,
    signal: null,
    ...changes,
  };
}
function channel(visibility: string, members: any[] = []) {
  return {
    id: 'channel',
    visibility,
    status: 'ACTIVE',
    deletedAt: null,
    linkOnly: false,
    members,
  };
}
function bout(changes: any = {}) {
  return {
    status: 'OPEN',
    publishedAt: past,
    redactedAt: null,
    rootPostId: null,
    channelId: null,
    seasons: [],
    ...changes,
  };
}
const policy = (
  surface: DiscoveryPostsArgs['surface'],
  userId?: string,
  members: string[] = [],
  extra: Partial<DiscoveryPostsArgs> = {},
) => discoveryAccessWhere({ surface, userId, ...extra }, {} as never, members);

describe('discovery current access policy', () => {
  for (const surface of ['home', 'channel', 'search'] as const) {
    it(`${surface} preserves private-channel and private-post access for authorized viewers only`, async () => {
      const member = await policy(surface, 'viewer', ['channel']);
      const stranger = await policy(surface, 'stranger');
      const guest = await policy(surface);
      const author = await policy(surface, 'author');
      for (const visibility of ['PUBLIC', 'SYSTEM', 'PRIVATE']) {
        const item = post({
          visibility: 'PRIVATE',
          channelId: 'channel',
          channel: channel(visibility, [{ userId: 'viewer', status: 'ACTIVE' }]),
        });
        assert.equal(matches(item, member), true, `${visibility}: active member`);
        assert.equal(matches(item, author), true, `${visibility}: author`);
        assert.equal(matches(item, stranger), false, `${visibility}: stranger`);
        assert.equal(matches(item, guest), false, `${visibility}: guest`);
      }
      const privateChannelItem = post({
        channelId: 'channel',
        channel: channel('PRIVATE', [{ userId: 'viewer', status: 'ACTIVE' }]),
      });
      assert.equal(matches(privateChannelItem, member), true);
      assert.equal(matches(privateChannelItem, stranger), false);
    });
  }
  for (const surface of ['explore', 'sidebar'] as const) {
    it(`${surface} cannot expose private candidates even to their member or author`, async () => {
      const where = await policy(surface, 'author', ['channel']);
      assert.equal(matches(post(), where), true);
      for (const visibility of ['PUBLIC', 'SYSTEM', 'PRIVATE']) {
        assert.equal(
          matches(
            post({
              visibility: 'PRIVATE',
              channelId: 'channel',
              channel: channel(visibility, [{ userId: 'author', status: 'ACTIVE' }]),
            }),
            where,
          ),
          false,
        );
      }
      assert.equal(
        matches(
          post({
            channelId: 'channel',
            channel: channel('PRIVATE', [{ userId: 'author', status: 'ACTIVE' }]),
          }),
          where,
        ),
        false,
      );
    });
  }
  it('revalidates publication, deletion, blocks, author/channel status and hidden parent roles', async () => {
    const where = await policy('home', 'viewer');
    for (const changes of [
      { status: 'DRAFT' },
      { deletedAt: past },
      { publishedAt: future },
      { document: null },
      { author: { isActive: false, deletedAt: null, blockedBy: [] } },
      { author: { isActive: true, deletedAt: past, blockedBy: [] } },
      {
        author: { isActive: true, deletedAt: null, blockedBy: [{ blockerId: 'viewer' }] },
      },
      { channelId: 'channel', channel: { ...channel('PUBLIC'), status: 'SUSPENDED' } },
      { channelId: 'channel', channel: { ...channel('PUBLIC'), linkOnly: true } },
      { boutRoot: bout({ redactedAt: past }) },
      { signal: { status: 'ACTIVE', bout: bout({ status: 'DRAFT' }), missionId: null } },
      {
        signal: {
          status: 'ACTIVE',
          bout: bout(),
          missionId: 'mission',
          mission: { status: 'DRAFT', publishedAt: past, redactedAt: null, postId: null },
        },
      },
    ])
      assert.equal(matches(post(changes), where), false, JSON.stringify(changes));
  });
  it('keeps locked posts eligible for safe preview hydration and separates ordinary/Signal/recruitment roles', async () => {
    assert.equal(
      matches(
        post({ accessMode: 'PREMIUM', paywalls: [{ status: 'ACTIVE' }] }),
        await policy('home'),
      ),
      true,
    );
    const ordinary = post();
    const signal = post({ signal: { status: 'ACTIVE', bout: bout(), missionId: null } });
    const recruitment = post({ boutRoot: bout() });
    for (const [type, expected] of [
      ['post', [true, false, false]],
      ['stories', [true, true, false]],
      ['signal', [false, true, false]],
      ['recruitment', [false, false, true]],
    ] as const) {
      const where = await policy('home', undefined, [], { type });
      assert.deepEqual(
        [ordinary, signal, recruitment].map((item) => matches(item, where)),
        expected,
        type,
      );
    }
  });
});
