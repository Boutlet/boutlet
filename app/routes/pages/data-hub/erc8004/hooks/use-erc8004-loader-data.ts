import { useLoaderData } from 'react-router';

import type { loader } from '../erc8004';

export default function useErc8004LoaderData() {
  return useLoaderData<typeof loader>();
}
