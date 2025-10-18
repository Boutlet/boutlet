import { useLoaderData } from 'react-router';

import type { loader } from '../explorer';

export default function useExplorerLoaderData() {
  return useLoaderData<typeof loader>();
}
