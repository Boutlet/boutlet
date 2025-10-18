import mempoolJS from '@mempool/mempool.js';

export const mempool = mempoolJS({
  hostname: 'mempool.space',
  network: 'mainnet',
});
