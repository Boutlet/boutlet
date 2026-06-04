import type { LoaderFunctionArgs, MetaFunction } from 'react-router';

import { channelPostsLoader } from '~/.server/controllers/home/channel-posts.controller';
import { mergeMeta } from '~/lib/meta';

export const loader = async (args: LoaderFunctionArgs) => {
  return channelPostsLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function ChannelSettingsPage() {
  return <div>채널 설정</div>;
}
