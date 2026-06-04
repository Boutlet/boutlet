import { useLoaderData } from 'react-router';

import type { loader } from '../channel-members/channel-members';

export default function useChannelMembersLoaderData() {
  return useLoaderData<typeof loader>();
}
