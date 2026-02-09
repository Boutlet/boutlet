import type { MetaFunction, ShouldRevalidateFunctionArgs } from 'react-router';

import { AgentsDiscoverPageLoader } from '~/.server/controllers/agents/discover.controller';
import { mergeMeta } from '~/lib/meta';

export const loader = AgentsDiscoverPageLoader;

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  const paramsToCheck = ['orderBy', 'keyword'];
  return paramsToCheck.some((key) => {
    const currentVal = currentUrl.searchParams.get(key);
    const nextVal = nextUrl.searchParams.get(key);
    return currentVal !== nextVal;
  });
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function AgentsDiscoverPage() {
  return <div>Agents Discover Page</div>;
}
