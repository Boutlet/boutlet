import type { PayableToken } from '~/common/config';
import type { Network } from '~/common/network';

export type PaywallOptionItem = {
  id: string;
  optionLabel: string;
  network: Network;
  token: PayableToken;
  price: string;
  payTo: string;
  settlementMethod: string;
  isDefault: 'true' | 'false';
};

export type PaywallThumbnailValue = {
  fileId: string;
  key?: string;
  url: string;
  width?: number | null;
  height?: number | null;
  blurhash?: string | null;
  dominantColorHex?: string | null;
  status?: 'processing' | 'ready';
};
