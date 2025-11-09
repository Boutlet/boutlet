import { type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { bitcoinLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { mergeMeta } from '~/lib/meta';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(bitcoinLoader, args);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function EvmPage() {
  return (
    <div>
      <div>Evm</div>
    </div>
  );
}
