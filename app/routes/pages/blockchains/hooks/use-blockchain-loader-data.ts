import { useLoaderData } from 'react-router';

import type { loader } from '../bitcoin/bitcoin-block/bitcoin-block';

export default function useBlockchainLoaderData() {
  return useLoaderData<typeof loader>();
}
