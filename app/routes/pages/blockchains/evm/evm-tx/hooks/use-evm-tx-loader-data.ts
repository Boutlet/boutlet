import { useLoaderData } from 'react-router';

import type { clientLoader } from '../evm-tx';

export default function useEvmTxLoaderData() {
  return useLoaderData<typeof clientLoader>();
}
