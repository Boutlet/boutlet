import { useLoaderData } from 'react-router';

import type { loader } from '../bitcoin';

export default function useBitcoinLoaderData() {
  return useLoaderData<typeof loader>();
}
