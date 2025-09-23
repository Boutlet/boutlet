import { useLoaderData } from 'react-router';

import type { loader } from '../default';

export default function useDefaultLoaderData() {
  return useLoaderData<typeof loader>();
}
