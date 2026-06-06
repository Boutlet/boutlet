import { ChannelStatus } from '@prisma/client';
import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { findChannelBySlug } from '~/.server/services/channels/channel.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';

export const channelPostsLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { channelSlug } = params;
  const [t, userId] = await Promise.all([
    localize(request, 'channel'),
    userIdFromSession(request),
  ]);
  const channel = await findChannelBySlug(channelSlug, userId);
  if (channel.status === ChannelStatus.DELETED) {
    return redirect('/');
  }
  return { t, channel };
};
