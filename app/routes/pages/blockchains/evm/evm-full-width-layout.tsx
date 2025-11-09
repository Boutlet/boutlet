import { type LoaderFunctionArgs, Outlet } from 'react-router';

import { evmLayoutLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';

import EvmHeader from './components/evm-header';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmLayoutLoader, args);
};

export default function EvmFullWidthLayout() {
  return (
    <div className="@container relative pb-24 t:pb-8">
      <EvmHeader />
      <div className="flex justify-center">
        <div className="w-full py-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
