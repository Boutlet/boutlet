import { useLoaderData } from 'react-router';

import type { loader } from '../user-purchases';

export default function usePurchasesLoaderData() {
  return useLoaderData<typeof loader>();
}
