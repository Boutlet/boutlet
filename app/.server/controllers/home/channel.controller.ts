import type { LoaderFunctionArgs } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { findChannelBySlug } from '~/.server/services/channels/channel.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';

export const channelMembersLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { channelSlug } = params;
  const [t, userId] = await Promise.all([
    localize(request, 'home'),
    userIdFromSession(request),
  ]);
  const channel = await findChannelBySlug(channelSlug, userId);
  return { t, channel };
};
