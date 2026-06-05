import { useLoaderData } from 'react-router';

import type { loader } from '../channel-posts';

export default function useChannelSettingsLoaderData() {
  return useLoaderData<typeof loader>();
}
