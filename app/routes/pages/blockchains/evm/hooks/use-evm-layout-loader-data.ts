import { useLoaderData } from 'react-router';

import type { loader } from '../evm-layout';

export default function useEvmLayoutLoaderData() {
  return useLoaderData<typeof loader>();
}
