import { useLoaderData } from 'react-router';

import type { clientLoader } from '../evm-address-page';

export default function useEvmAddressLoaderData() {
  return useLoaderData<typeof clientLoader>();
}
