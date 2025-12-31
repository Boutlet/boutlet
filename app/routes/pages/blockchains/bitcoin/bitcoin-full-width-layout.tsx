import {
  type LoaderFunctionArgs,
  Outlet,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';

import { bitcoinLayoutLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import BitcoinHeader from './components/bitcoin-header';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(bitcoinLayoutLoader, args);
};

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export default function BitcoinFullWidthLayout() {
  return (
    <div className="@container relative pb-24 t:pb-8">
      <BitcoinHeader />
      <div className="flex justify-center">
        <div className="w-full py-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
