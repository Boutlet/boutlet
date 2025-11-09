import { useLoaderData } from 'react-router';

import type { loader } from '../bitcoin-layout';

export default function useBitcoinLayoutLoaderData() {
  return useLoaderData<typeof loader>();
}
