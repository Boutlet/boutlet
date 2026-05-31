import { useLoaderData } from 'react-router';

import type { loader } from '../channel-posts';

export default function useChannelPostsLoaderData() {
  return useLoaderData<typeof loader>();
}
