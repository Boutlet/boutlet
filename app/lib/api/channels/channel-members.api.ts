import { type ChannelMemberRole } from '@prisma/client';

import type { SearchTotalResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { ChannelMemberData, ChannelMemberDetails } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

export async function channelMemberJoin(channelId: string, signal?: AbortSignal) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members`,
    {
      method: 'POST',
      credentials: 'include',
      signal,
    },
  );
  return response;
}

export async function channelMemberLeave(channelId: string, signal?: AbortSignal) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members`,
    {
      method: 'DELETE',
      credentials: 'include',
      signal,
    },
  );
  return response;
}

export async function channelMemberJoinRequestApprove(
  channelId: string,
  memberId: string,
) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/join-request`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelMemberJoinRequestReject(
  channelId: string,
  memberId: string,
  note?: string,
) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/join-request`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ note, status: 'REJECTED' }),
    },
  );
  return response;
}

export async function channelMemberRemove(channelId: string, memberId: string) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/remove`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelMemberBan(channelId: string, memberId: string) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/ban`,
    {
      method: 'POST',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelMemberUnban(channelId: string, memberId: string) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/ban`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelMemberChangeRole(
  channelId: string,
  memberId: string,
  role: ChannelMemberRole,
) {
  const response = await safeFetch<ChannelMemberData, HandledError>(
    `/api/channels/${channelId}/members/${memberId}/role`,
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ role }),
    },
  );
  return response;
}

interface ChannelMembersListArgs {
  channelId: string;
  memberId?: string;
  roles?: ChannelMemberRole[];
  status?: string;
  keyword?: string;
  orderBy?: string;
  limit?: number;
  cursor?: string | null;
}

export async function channelMembersList(args: ChannelMembersListArgs) {
  const query = formatQuery({
    memberId: args.memberId,
    roles: args.roles,
    status: args.status,
    keyword: args.keyword,
    orderBy: args.orderBy,
    limit: args.limit,
    cursor: args.cursor,
  });
  const response = await safeFetch<SearchTotalResult<ChannelMemberDetails>, HandledError>(
    `/api/channels/${args.channelId}/members?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}

export async function channelMembersOrder(channelMemberIds: string[]) {
  const response = await safeFetch<{ updated: boolean }, HandledError>(
    `/api/channels/members/order`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ channelMemberIds }),
    },
  );
  return response;
}
