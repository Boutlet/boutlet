import { useLoaderData } from 'react-router';

import type { loader } from '../agents-discover';

export default function useAgentsDiscoverLoaderData() {
  return useLoaderData<typeof loader>();
}
