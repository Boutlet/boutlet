import { useLoaderData } from 'react-router';

import type { loader } from '../discover';

export default function useDiscoverLoaderData() {
  return useLoaderData<typeof loader>();
}
