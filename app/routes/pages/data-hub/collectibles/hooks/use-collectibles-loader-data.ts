import { useLoaderData } from 'react-router';

import type { loader } from '../collectibles';

export default function useCollectiblesLoaderData() {
  return useLoaderData<typeof loader>();
}
