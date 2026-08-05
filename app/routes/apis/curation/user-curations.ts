import type { PostCurationPositionStatus } from '@prisma/client';

import type { HandledError } from '~/common/types/common.types';
import type {
  CurationPositionOrder,
  CurationPositionsResult,
  CurationTransactionsResult,
  CurationTransactionStatus,
} from '~/lib/api/curation/types/curation.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';

interface UserCurationListArgs {
  orderBy?: CurationPositionOrder;
  limit?: number;
  cursor?: string | null;
  signal?: AbortSignal;
}

export function userCurationPositionsList(
  args: UserCurationListArgs & { status?: PostCurationPositionStatus } = {},
) {
  const query = formatQuery({
    status: args.status,
    orderBy: args.orderBy,
    limit: args.limit,
    cursor: args.cursor ?? undefined,
  });
  return safeFetch<CurationPositionsResult, HandledError>(
    `/api/posts/curation/positions${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: args.signal,
    },
  );
}

export function userCurationTransactionsList(
  args: UserCurationListArgs & { status?: CurationTransactionStatus } = {},
) {
  const query = formatQuery({
    status: args.status,
    orderBy: args.orderBy,
    limit: args.limit,
    cursor: args.cursor ?? undefined,
  });
  return safeFetch<CurationTransactionsResult, HandledError>(
    `/api/posts/curation/transactions${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      signal: args.signal,
    },
  );
}
