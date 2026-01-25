import { useLoaderData } from 'react-router';

import type { loader } from '../bazaar';

export default function useBazaarLoaderData() {
  return useLoaderData<typeof loader>();
}
