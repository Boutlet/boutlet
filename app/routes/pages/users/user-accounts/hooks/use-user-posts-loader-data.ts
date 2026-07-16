import { useLoaderData } from 'react-router';

import type { loader } from '../../user-posts';

export default function useUserPostsLoaderData() {
  return useLoaderData<typeof loader>();
}
