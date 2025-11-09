import { useLoaderData } from 'react-router';

import type { clientLoader } from '../evm-block';

export default function useEvmBlockLoaderData() {
  return useLoaderData<typeof clientLoader>();
}
