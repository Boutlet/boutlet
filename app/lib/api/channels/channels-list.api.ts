import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { ChannelData } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface ChannelsListArgs {
  ownerId?: string;
  onlyJoined?: boolean;
  onlyWritable?: boolean;
  isVisible?: boolean;
  topic?: string;
  categories?: string[];
  tags?: string[];
  keyword?: string;
  orderBy?: string;
  limit?: number;
  cursor?: string | null;
}

export async function channelsList(args: ChannelsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<SearchResult<ChannelData>, HandledError>(
    `/api/channels?${query}`,
    {
      method: 'GET',
      credentials: 'include',
    },
  );
  return response;
}
