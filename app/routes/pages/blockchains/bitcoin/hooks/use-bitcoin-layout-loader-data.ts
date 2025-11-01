import { useLoaderData } from 'react-router';

import type { clientLoader } from '../bitcoin-layout';

export default function useBitcoinLayoutLoaderData() {
  return useLoaderData<typeof clientLoader>();
}
