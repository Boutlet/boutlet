import { useLoaderData } from 'react-router';

import type { loader } from '../user-accounts';

export default function useUserAccountsLoaderData() {
  return useLoaderData<typeof loader>();
}
