import type { ClientLoaderFunctionArgs } from 'react-router';

import type {
  UserCurationListResult,
  UserCurationTab,
} from '~/lib/api/curation/types/curation.types';
import {
  userCurationPositionsList,
  userCurationTransactionsList,
} from '~/routes/apis/curation/user-curations';

const PAGE_SIZE = 40;

function resolveUserCurationTab(request: Request): UserCurationTab {
  const tab = new URL(request.url).searchParams.get('tab');
  return tab === 'transactions' ? 'transactions' : 'positions';
}

export const userCurationsClientLoader = async ({
  request,
}: ClientLoaderFunctionArgs) => {
  const tab = resolveUserCurationTab(request);
  const responsePromise =
    tab === 'transactions'
      ? userCurationTransactionsList({ limit: PAGE_SIZE })
      : userCurationPositionsList({ limit: PAGE_SIZE });

  const curations: Promise<UserCurationListResult> = responsePromise.then((response) => {
    if (response.ok === false) {
      throw new Error(response.data?.error?.message || 'User curation list fetch failed');
    }
    return {
      tab,
      cursor: response.data.cursor,
      items: response.data.items,
    } as UserCurationListResult;
  });

  return { tab, curations };
};
