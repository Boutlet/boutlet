import type {
  ChannelJoinPolicy,
  ChannelPostingPolicy,
  ChannelVisibility,
} from '@prisma/client';

import type { HandledError } from '~/common/types/common.types';
import type { ChannelData, ChannelMemberData } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';

interface ChannelCreateArgs {
  name: string;
  description?: string;
  rules?: string;
  visibility?: ChannelVisibility;
  joinPolicy?: ChannelJoinPolicy;
  postingPolicy?: ChannelPostingPolicy;
  topic: string;
  categories?: string[];
  tags?: string[];
  avatarId?: string;
}

export async function channelCreate(args: ChannelCreateArgs) {
  const response = await safeFetch<ChannelData, HandledError>('/api/channels', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(args),
  });
  return response;
}

export async function channelMemberJoin(channelId: string) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelById(channelId: string) {
  const response = await safeFetch<ChannelData, HandledError>(
    `/api/channels/${channelId}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
