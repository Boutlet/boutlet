import {
  type CurationRevenuePolicy,
  isCurrentCurationRevenuePolicy,
} from '~/lib/curation-revenue-policy';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';

import { ComposeRequestError } from './compose.api';

/** Public payment capabilities, without server-owned settlement addresses. */
export type PaywallCurrency = {
  id: string;
  network: string;
  networkLabel: string;
  tokenSymbol: string;
  tokenDecimals: number;
  testnet: boolean;
};

export type PaywallCapabilities = {
  currencies: PaywallCurrency[];
  maxOptions: number;
  limitedSalesEnabled?: boolean;
  revenuePolicy?: CurationRevenuePolicy | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function parsePaywallCapabilities(value: unknown): PaywallCapabilities {
  if (
    !isRecord(value) ||
    !Array.isArray(value.currencies) ||
    !Number.isInteger(value.maxOptions) ||
    Number(value.maxOptions) < 1 ||
    Number(value.maxOptions) > 8
  )
    throw new TypeError(uiText('editor.weCouldnTReadThePostResponse_ca2f2'));
  if (value.revenuePolicy != null && !isCurrentCurationRevenuePolicy(value.revenuePolicy))
    throw new TypeError(uiText('editor.weCouldnTReadThePostResponse_ca2f2'));
  const ids = new Set<string>();
  const rails = new Set<string>();
  const currencies = value.currencies.map((item) => {
    if (
      !isRecord(item) ||
      !['id', 'network', 'networkLabel', 'tokenSymbol'].every(
        (field) => typeof item[field] === 'string' && item[field].trim(),
      ) ||
      !Number.isInteger(item.tokenDecimals) ||
      Number(item.tokenDecimals) < 0 ||
      Number(item.tokenDecimals) > 255 ||
      typeof item.testnet !== 'boolean'
    )
      throw new TypeError(uiText('editor.weCouldnTReadThePostResponse_ca2f2'));
    const currency = item as PaywallCurrency;
    const rail = `${currency.network}:${currency.tokenSymbol}`;
    if (ids.has(currency.id) || rails.has(rail))
      throw new TypeError(uiText('editor.weCouldnTReadThePostResponse_ca2f2'));
    ids.add(currency.id);
    rails.add(rail);
    return {
      id: currency.id,
      network: currency.network,
      networkLabel: currency.networkLabel,
      tokenSymbol: currency.tokenSymbol,
      tokenDecimals: currency.tokenDecimals,
      testnet: currency.testnet,
    };
  });
  return {
    currencies,
    maxOptions: Number(value.maxOptions),
    ...(value.limitedSalesEnabled === true && { limitedSalesEnabled: true }),
    revenuePolicy: isCurrentCurationRevenuePolicy(value.revenuePolicy)
      ? value.revenuePolicy
      : null,
  };
}

/** Never guess supported tokens if Server is unavailable or older than this editor. */
export async function getPaywallCapabilities(
  signal?: AbortSignal,
): Promise<PaywallCapabilities> {
  signal?.throwIfAborted();
  const result = await safeFetch<unknown>('/api/posts/paywall-capabilities', {
    credentials: 'include',
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
  });
  signal?.throwIfAborted();
  if (!result.ok)
    throw new ComposeRequestError(
      uiText(
        result.status === 401
          ? 'editor.pleaseLogInAndTryAgain_52c3a'
          : 'editor.weCouldnTCompleteYourRequestPleaseTryAgain_14ad1',
      ),
      result.status,
    );
  return parsePaywallCapabilities(result.data);
}
