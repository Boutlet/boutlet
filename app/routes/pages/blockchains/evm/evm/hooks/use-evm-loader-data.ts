import { useLoaderData } from 'react-router';

import type { loader } from '../evm';

export default function useEvmLoaderData() {
  return useLoaderData<typeof loader>();
}
