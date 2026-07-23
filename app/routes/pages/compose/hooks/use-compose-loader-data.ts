import { useLoaderData } from 'react-router';

import type { loader } from '../compose';

export default function useComposeLoaderData() {
  return useLoaderData<typeof loader>();
}
