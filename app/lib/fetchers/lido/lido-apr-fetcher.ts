import { fetchJson } from '~/lib/utils';

import type { LidoApr } from './types/lido-apr';

export const fetchLidoEthApr = async () => {
  const url = 'https://eth-api.lido.fi/v1/protocol/eth/apr/last';
  const response = await fetchJson<LidoApr>(url, {
    method: 'GET',
  });

  return response.data;
};
