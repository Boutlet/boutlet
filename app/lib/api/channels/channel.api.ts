import type {
  ChannelJoinPolicy,
  ChannelPostingPolicy,
  ChannelStatus,
  ChannelVisibility,
} from '@prisma/client';

import type { HandledError } from '~/common/types/common.types';
import type { ChannelData } from '~/common/types/data.types';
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

interface ChannelUpdateArgs {
  channelId: string;
  name?: string;
  description?: string;
  rules?: string;
  status?: ChannelStatus;
  visibility?: ChannelVisibility;
  joinPolicy?: ChannelJoinPolicy;
  postingPolicy?: ChannelPostingPolicy;
  commentPolicy?: ChannelPostingPolicy;
  topic?: string;
  categories?: string[];
  tags?: string[];
  avatarId?: string;
  coverFileId?: string;
}

export async function channelUpdate(args: ChannelUpdateArgs) {
  const response = await safeFetch<ChannelData, HandledError>(
    `/api/channels/${args.channelId}`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        name: args.name,
        description: args.description,
        rules: args.rules,
        status: args.status,
        visibility: args.visibility,
        joinPolicy: args.joinPolicy,
        postingPolicy: args.postingPolicy,
        commentPolicy: args.commentPolicy,
        topic: args.topic,
        categories: args.categories,
        tags: args.tags,
        avatarId: args.avatarId,
        coverFileId: args.coverFileId,
      }),
    },
  );
  return response;
}

export async function channelDelete(channelId: string, deleteChannelName: string) {
  const response = await safeFetch<
    {
      channelId: string;
      outcome: 'deleted' | 'deletion-requested';
      status: ChannelStatus;
      deletedAt: string | null;
      deletedBy: string | null;
    },
    HandledError
  >(`/api/channels/${channelId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      message: deleteChannelName,
    }),
  });
  return response;
}
