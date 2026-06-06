import { ChannelStatus } from '@prisma/client';
import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { validateSearchParams } from '~/.server/lib/utils';
import { type MembersLoader, membersLoaderSchema } from '~/.server/schemas/members';
import { findChannelBySlug } from '~/.server/services/channels/channel.service';
import { searchChannelMembers } from '~/.server/services/channels/channel-members.service';
import { userIdFromSession } from '~/.server/services/cookies/user-session.service';
import { OrderBy } from '~/common/constants';
import { toSafeJson } from '~/lib/utils';

export const channelMembersLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { channelSlug } = params;
  const [t, userId] = await Promise.all([
    localize(request, 'channel'),
    userIdFromSession(request),
  ]);
  const { keyword, status } = validateSearchParams<MembersLoader>(
    request,
    membersLoaderSchema,
  );
  const channel = await findChannelBySlug(channelSlug, userId);
  if (channel.status === ChannelStatus.DELETED) {
    return redirect('/');
  }
  const members = searchChannelMembers({
    channelId: channel.id,
    keyword,
    status,
    orderBy: OrderBy.DESC,
    limit: 40,
  }).then((data) => toSafeJson(data));
  return { t, channel, members };
};

export const channelSettingsLoader = async ({ request, params }: LoaderFunctionArgs) => {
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
