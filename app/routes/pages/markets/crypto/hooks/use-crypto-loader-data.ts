import { useLoaderData } from 'react-router';

import type { loader } from '../crypto';

export default function useCryptoLoaderData() {
  return useLoaderData<typeof loader>();
}
