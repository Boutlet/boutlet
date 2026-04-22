import { useLoaderData } from 'react-router';

import type { loader } from '../collections';

export default function useCollectionsLoaderData() {
  return useLoaderData<typeof loader>();
}
