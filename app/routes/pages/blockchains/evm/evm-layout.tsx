import {
  type LoaderFunctionArgs,
  Outlet,
  type ShouldRevalidateFunctionArgs,
} from 'react-router';

import { evmLayoutLoader } from '~/.server/controllers/blockchains/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { shouldRevalidateBySearchParams } from '~/lib/utils';

import EvmHeader from './components/evm-header';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmLayoutLoader, args);
};

export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
}: ShouldRevalidateFunctionArgs) => {
  return !shouldRevalidateBySearchParams(currentUrl, nextUrl, ['feed']);
};

export default function EvmLayout() {
  return (
    <div className="@container relative pb-24 t:pb-8">
      <EvmHeader />
      <div className="flex justify-center">
        <div className="w-full px-4 py-8 @5xl:max-w-[1024px]">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
