import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { UserAccountPreview } from '~/common/types/data.types';
import { getListSession } from '~/lib/lists/list-session';

import { accountsKey, type WalletAccountsPage } from './user-accounts.api';

export type UserAccountsChange = {
  type: 'label' | 'primary' | 'remove';
  account: UserAccountPreview;
};

/** Apply only confirmed mutations, then refresh every kind filter from the server. */
export async function refreshUserAccounts(
  client: QueryClient,
  viewerId: string,
  generation: number,
  change?: UserAccountsChange,
): Promise<void> {
  const current = () => {
    const state = getListSession(client);
    return state.session?.viewerId === viewerId && state.generation === generation;
  };
  if (!current()) return;
  const queryKey = accountsKey(viewerId).slice(0, 3);
  await client.cancelQueries({ queryKey });
  if (!current()) return;
  if (change) {
    client.setQueriesData<InfiniteData<WalletAccountsPage, string | null>>(
      { queryKey },
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.flatMap((item) => {
              if (change.type === 'remove')
                return item.id === change.account.id ? [] : [item];
              if (item.id === change.account.id) return [change.account];
              return [change.type === 'primary' ? { ...item, isPrimary: false } : item];
            }),
          })),
        },
    );
  }
  // One primary response does not describe the complete list. Refetch active filters,
  // and mark inactive ones stale so returning to them obtains authoritative data.
  await client.invalidateQueries({ queryKey, refetchType: 'active' });
}
