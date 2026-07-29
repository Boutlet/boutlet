import { PayableToken } from '~/common/config';
import { Network } from '~/common/network';

import type {
  PaywallOptionItem,
  PaywallThumbnailValue,
} from '../types/paywall-block.types';

export function createStablePaywallKey() {
  return `pw_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function createOptionId() {
  return `pwo_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function toStringValue(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

export function parseThumbnailJson(value: unknown): PaywallThumbnailValue | null {
  if (typeof value !== 'string' || value.trim() === '') return null;

  try {
    const parsed = JSON.parse(value) as PaywallThumbnailValue | null;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.fileId !== 'string' || typeof parsed.url !== 'string') return null;

    return {
      fileId: parsed.fileId,
      key: typeof parsed.key === 'string' ? parsed.key : undefined,
      url: parsed.url,
      width: typeof parsed.width === 'number' ? parsed.width : null,
      height: typeof parsed.height === 'number' ? parsed.height : null,
      blurhash: typeof parsed.blurhash === 'string' ? parsed.blurhash : null,
      dominantColorHex:
        typeof parsed.dominantColorHex === 'string' ? parsed.dominantColorHex : null,
      status: parsed.status === 'processing' ? 'processing' : 'ready',
    };
  } catch {
    return null;
  }
}

export function stringifyThumbnailJson(value: PaywallThumbnailValue | null | undefined) {
  if (!value) return '';
  return JSON.stringify(value);
}

export function createDefaultOption(): PaywallOptionItem {
  return {
    id: createOptionId(),
    optionLabel: '',
    network: Network.GIWA_SEPOLIA,
    token: PayableToken.T_USDC,
    price: '',
    payTo: '',
    settlementMethod: 'x402',
    isDefault: 'true',
  };
}

export function parseOptionsJson(value: unknown): PaywallOptionItem[] {
  const raw = toStringValue(value, '');
  if (!raw) {
    return [createDefaultOption()];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createDefaultOption()];
    }

    return parsed.map((item) => ({
      id: typeof item?.id === 'string' ? item.id : createOptionId(),
      optionLabel: typeof item?.optionLabel === 'string' ? item.optionLabel : '',
      network:
        typeof item?.network === 'string'
          ? (item.network as Network)
          : Network.GIWA_SEPOLIA,
      token:
        typeof item?.token === 'string'
          ? (item.token as PayableToken)
          : PayableToken.T_USDC,
      price: typeof item?.price === 'string' ? item.price : '1',
      payTo: typeof item?.payTo === 'string' ? item.payTo : '',
      settlementMethod:
        typeof item?.settlementMethod === 'string' ? item.settlementMethod : 'x402',
      isDefault: item?.isDefault === 'false' ? 'false' : 'true',
    }));
  } catch {
    return [createDefaultOption()];
  }
}

export function stringifyOptions(options: PaywallOptionItem[]) {
  return JSON.stringify(options);
}
