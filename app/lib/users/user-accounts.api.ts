import type { UserAccountPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { isRecord } from '~/lib/posts/home-posts.dto';

export type WalletAccountKind = 'EOA' | 'SMART_ACCOUNT';
export type WalletAccountsPage = {
  items: UserAccountPreview[];
  cursor: string | null;
};
export const accountsKey = (viewerId: string, kind?: WalletAccountKind) =>
  ['lists', 'user-accounts', { viewerId }, { kind: kind ?? null }] as const;

export class WalletAccountsError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'WalletAccountsError';
  }
}

const accountIdPattern = /^[a-zA-Z0-9_-]{1,32}$/;
const datePattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const caipPattern = /^[-a-z0-9]{3,8}:[-_a-zA-Z0-9]{1,32}$/;

function isDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    datePattern.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function isToken(value: unknown, maximum: number): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maximum &&
    value.trim() === value &&
    [...value].every((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
  );
}

/** Unknown but valid CAIP-2 chains remain readable; payment-only chain allowlists do not apply. */
function isActiveCaip(value: unknown): value is string {
  if (typeof value !== 'string' || !caipPattern.test(value)) return false;
  if (!value.startsWith('eip155:')) return true;
  const reference = value.slice('eip155:'.length);
  return /^(0|[1-9]\d*)$/.test(reference) && Number.isSafeInteger(Number(reference));
}

function isRevokedCaip(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const separator = value.indexOf(':revoked:');
  return (
    separator > 0 &&
    isActiveCaip(value.slice(0, separator)) &&
    isDate(value.slice(separator + ':revoked:'.length))
  );
}

function accountFrom(value: unknown, allowRevoked = false): UserAccountPreview | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    !accountIdPattern.test(value.id) ||
    !(isActiveCaip(value.caip) || (allowRevoked && isRevokedCaip(value.caip))) ||
    !isToken(value.address, 120) ||
    (value.caip.startsWith('eip155:') && !/^0x[\da-fA-F]{40}$/.test(value.address)) ||
    !['EOA', 'SMART_ACCOUNT'].includes(value.kind as string) ||
    typeof value.isPrimary !== 'boolean' ||
    !(
      value.label === null ||
      (typeof value.label === 'string' && value.label.length <= 100)
    ) ||
    !(
      value.walletProvider === undefined ||
      value.walletProvider === null ||
      isToken(value.walletProvider, 64)
    ) ||
    !(value.verifiedAt === null || isDate(value.verifiedAt)) ||
    !isDate(value.createdAt) ||
    !isDate(value.updatedAt)
  )
    return null;
  // Never carry an accidental private field (userId/extra/signature) into the management cache.
  return {
    id: value.id,
    caip: value.caip,
    address: value.address,
    kind: value.kind as WalletAccountKind,
    isPrimary: value.isPrimary,
    label: value.label as string | null,
    ...(value.walletProvider !== undefined && {
      walletProvider: value.walletProvider as string | null,
    }),
    verifiedAt: value.verifiedAt as string | null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

export function isUserAccountPreview(value: unknown): value is UserAccountPreview {
  return accountFrom(value) !== null;
}

/** Empty names remove the label; the limit applies to the trimmed value sent to the server. */
export function normalizeUserAccountLabel(value: string): string | null {
  if (typeof value !== 'string')
    throw new WalletAccountsError(uiText('profile.walletAccountInvalid'));
  const label = value.trim();
  if (label.length > 100)
    throw new WalletAccountsError(uiText('profile.walletLabelTooLong'));
  return label || null;
}

function validateAccountId(accountId: string) {
  if (typeof accountId !== 'string' || !accountIdPattern.test(accountId))
    throw new WalletAccountsError(uiText('profile.walletAccountIdInvalid'));
}

async function request(
  path: string,
  method: 'GET' | 'PUT' | 'DELETE',
  signal: AbortSignal,
  body?: { label: string | null },
) {
  signal.throwIfAborted();
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal.throwIfAborted();
  if (!response.ok)
    throw new WalletAccountsError(
      response.status === 401
        ? uiText('profile.walletSessionExpired')
        : response.status === 403
          ? uiText('profile.walletForbidden')
          : uiText('profile.walletRequestFailed'),
      response.status,
    );
  return response.data;
}

export async function listUserAccounts(
  kind: WalletAccountKind | undefined,
  cursor: string | null,
  signal: AbortSignal,
): Promise<WalletAccountsPage> {
  if (
    (kind !== undefined && !['EOA', 'SMART_ACCOUNT'].includes(kind)) ||
    !(cursor === null || isToken(cursor, 2048))
  )
    throw new WalletAccountsError(uiText('profile.walletListInvalid'));
  const query = new URLSearchParams({ limit: '40', orderBy: 'desc' });
  if (kind) query.set('kind', kind);
  if (cursor) query.set('cursor', cursor);
  const data = await request(`/api/accounts/?${query}`, 'GET', signal);
  if (
    !isRecord(data) ||
    !Array.isArray(data.items) ||
    data.items.length > 40 ||
    !(data.cursor === null || (isToken(data.cursor, 2048) && data.cursor !== cursor)) ||
    (data.items.length === 0 && data.cursor !== null)
  )
    throw new WalletAccountsError(uiText('profile.walletListInvalid'));
  const items = data.items.map((item) => accountFrom(item));
  if (
    items.some((item) => !item || (kind && item.kind !== kind)) ||
    new Set(items.map((item) => item?.id)).size !== items.length
  )
    throw new WalletAccountsError(uiText('profile.walletListInvalid'));
  return { items: items as UserAccountPreview[], cursor: data.cursor as string | null };
}

export async function updateUserAccountLabel(
  accountId: string,
  label: string | null,
  signal: AbortSignal,
): Promise<UserAccountPreview> {
  validateAccountId(accountId);
  const normalized = label === null ? null : normalizeUserAccountLabel(label);
  const data = accountFrom(
    await request(`/api/accounts/${encodeURIComponent(accountId)}/label`, 'PUT', signal, {
      label: normalized,
    }),
  );
  if (!data || data.id !== accountId || data.label !== normalized)
    throw new WalletAccountsError(uiText('profile.walletLabelNotConfirmed'));
  return data;
}

export async function setPrimaryUserAccount(
  accountId: string,
  signal: AbortSignal,
): Promise<UserAccountPreview> {
  validateAccountId(accountId);
  const data = accountFrom(
    await request(
      `/api/accounts/${encodeURIComponent(accountId)}/primary`,
      'PUT',
      signal,
    ),
  );
  if (!data || data.id !== accountId || data.isPrimary !== true)
    throw new WalletAccountsError(uiText('profile.walletPrimaryNotConfirmed'));
  return data;
}

export async function removeUserAccount(
  accountId: string,
  signal: AbortSignal,
): Promise<UserAccountPreview> {
  validateAccountId(accountId);
  const data = accountFrom(
    await request(`/api/accounts/${encodeURIComponent(accountId)}`, 'DELETE', signal),
    true,
  );
  if (
    !data ||
    data.id !== accountId ||
    data.isPrimary !== false ||
    !isRevokedCaip(data.caip)
  )
    throw new WalletAccountsError(uiText('profile.walletRemoveNotConfirmed'));
  return data;
}
