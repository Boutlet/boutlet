import type { PrismaClient } from '@prisma/client';

import { NotFoundException } from '~/.server/lib/exceptions';

import {
  buildAccessibleConnectedPostWhere,
  type ConnectedPostPolicy,
  type ConnectedPostTarget,
} from './build-connected-post-where';

/** Revalidate the original on every page; an old cursor cannot bypass its visibility. */
export async function readConnectedPostTarget(
  reader: Pick<PrismaClient, 'post'>,
  postId: string,
  policy: ConnectedPostPolicy,
): Promise<ConnectedPostTarget> {
  const post = await reader.post.findFirst({
    where: {
      AND: [buildAccessibleConnectedPostWhere(policy), { id: postId }],
    },
    select: {
      id: true,
      signal: { select: { id: true } },
      mission: { select: { id: true, boutId: true } },
      boutRoot: { select: { id: true } },
    },
  });
  if (!post) {
    throw new NotFoundException('Post not found');
  }
  return {
    postId: post.id,
    // Signals and ordinary quotes have direct references only, never their parent's tree.
    boutId: post.signal ? null : (post.mission?.boutId ?? post.boutRoot?.id ?? null),
    missionId: post.signal ? null : (post.mission?.id ?? null),
  };
}
