import type { HandledError } from '~/common/types/common.types';
import type { UserAccountPreview } from '~/common/types/data.types';
import type {
  LinkedAccount,
  WalletChallengeResponse,
} from '~/hooks/use-web3/types/link-wallet.types';
import { safeFetch } from '~/lib/fetch';

interface AccountsChallengeArgs {
  address: string;
  caip: string;
  walletProvider?: 'metamask';
}

export async function accountsChallenge(
  args: AccountsChallengeArgs,
  signal?: AbortSignal,
) {
  return safeFetch<WalletChallengeResponse, HandledError>('/api/accounts/challenge', {
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(args),
  });
}

interface AccountsVerifyArgs {
  nonce: string;
  signature: string;
}

export async function accountsVerify(args: AccountsVerifyArgs, signal?: AbortSignal) {
  return safeFetch<LinkedAccount, HandledError>('/api/accounts/verify', {
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(args),
  });
}

export interface AccountsFaucetResponse {
  success: boolean;
  transaction: string;
  recipient: string;
  amount: string;
  amountAtomic: string;
  network: string;
}

export async function accountsFaucet() {
  return safeFetch<AccountsFaucetResponse, HandledError>('/api/accounts/faucet', {
    method: 'POST',
    credentials: 'include',
  });
}

export async function accountsDelete(accountId: string) {
  return safeFetch<UserAccountPreview, HandledError>(`/api/accounts/${accountId}`, {
    method: 'DELETE',
    credentials: 'include',
  });
}

interface AccountsUpdateLabelArgs {
  label: string | null;
}

export async function accountsUpdateLabel(
  accountId: string,
  args: AccountsUpdateLabelArgs,
) {
  return safeFetch<UserAccountPreview, HandledError>(`/api/accounts/${accountId}/label`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(args),
  });
}

export async function accountsSetPrimary(accountId: string) {
  return safeFetch<UserAccountPreview, HandledError>(
    `/api/accounts/${accountId}/primary`,
    {
      method: 'PUT',
      credentials: 'include',
    },
  );
}
