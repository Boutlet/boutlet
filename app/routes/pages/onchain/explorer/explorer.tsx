import type { LoaderFunctionArgs, MetaFunction } from 'react-router';

import { explorerLoader } from '~/.server/controllers/onchain.controller';
import { control } from '~/.server/lib/utils';
import { mergeMeta } from '~/lib/meta';

import OnchainSearch from './components/onchain-search';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(explorerLoader, args);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function ExplorerPage() {
  return (
    <div className="relative pb-8">
      <OnchainSearch />
    </div>
  );
}
