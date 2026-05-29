import { useLoaderData } from 'react-router';

import type { loader } from '../feed';

export default function useFeedLoaderData() {
  return useLoaderData<typeof loader>();
}
