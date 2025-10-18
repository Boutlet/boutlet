import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
} from 'react-router';

import { explorerLoader } from '~/.server/controllers/onchain.controller';
import { control } from '~/.server/lib/utils';
import { exploreClientLoader } from '~/client/explorer.client';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';

import OnchainSearch from './components/onchain-search';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(explorerLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof exploreClientLoader>(
    args,
    exploreClientLoader,
  );
};
clientLoader.hydrate = true as const;

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function ExplorerPage() {
  const data = useLoaderData<typeof clientLoader>();
  console.log('data', data.tip);

  return (
    <div className="relative pb-8">
      <OnchainSearch />
    </div>
  );
}
