import { type LoaderFunctionArgs, Outlet } from 'react-router';

import { bitcoinLayoutLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';

import BitcoinHeader from './components/bitcoin-header';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(bitcoinLayoutLoader, args);
};

export default function BitcoinLayout() {
  return (
    <div className="@container relative pb-24 t:pb-8">
      <BitcoinHeader />
      <div className="flex justify-center">
        <div className="w-full px-4 py-8 @5xl:max-w-[1024px]">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
