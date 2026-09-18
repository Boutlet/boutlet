import { prisma } from '~/.server/db/prisma/prisma';
import { serializeListValue } from '~/.server/services/posts/home-posts.dto';
import type { ChannelPreview } from '~/common/types/data.types';
import { isChannelWritable } from '~/lib/channels/channel-posting-policy';

/** Resolve a posting destination, including private channels the viewer can write to. */
export async function findWritableComposeChannel(
  slug: string,
  viewerId: string,
  signal: AbortSignal,
): Promise<ChannelPreview | null> {
  signal.throwIfAborted();
  const channel = await prisma.channel.findFirst({
    where: { slug, status: 'ACTIVE', deletedAt: null },
    select: {
      id: true,
      slug: true,
      name: true,
      lang: true,
      i18n: true,
      status: true,
      visibility: true,
      currentAvatar: { select: { renderCache: true } },
      postingPolicy: true,
      members: {
        where: { userId: viewerId },
        select: { role: true, status: true },
      },
    },
  });
  signal.throwIfAborted();
  if (
    !channel ||
    (channel.postingPolicy !== 'EVERYONE' &&
      !isChannelWritable(channel.postingPolicy, channel.members[0]))
  )
    return null;
  const { postingPolicy: _policy, members: _members, ...preview } = channel;
  return serializeListValue(preview) as ChannelPreview;
}
