import { type LoaderFunctionArgs, type MetaFunction, useLoaderData } from 'react-router';

import { evmLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { Skeleton } from '~/components/ui/skeleton';
import { mergeMeta } from '~/lib/meta';

import BlocksSkeleton from '../../explorer/components/blocks-skeleton';
import EvmBlocks from '../../explorer/components/evm/evm-blocks';
import EvmCongestion from './components/evm-congestion';
import EvmInfo from './components/evm-info';
import { useEvmBoard } from './hooks/use-evm-board';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(evmLoader, args);
};

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function EvmPage() {
  const {
    network,
    evmBlocks: initialEvmBlocks,
    ethereumApr: promiseEthereumApr,
  } = useLoaderData<typeof loader>();

  const { evmBlocks, ethereumApr } = useEvmBoard({
    network,
    initialEvmBlocks,
    promiseEthereumApr,
  });

  const isLoading = !evmBlocks.length;

  return (
    <div>
      <div>
        {evmBlocks.length ? (
          <EvmBlocks network={network} evmBlocks={evmBlocks} className="pl-4 @lg:pl-8" />
        ) : (
          <BlocksSkeleton />
        )}
      </div>
      <div className="flex justify-center">
        <div className="w-full space-y-5 px-4 py-8 @4xl:max-w-[896px]">
          {isLoading && (
            <div className="h-[138px] rounded-lg border px-9 pt-9.5 pb-10">
              <div className="flex w-[120px] flex-col items-end gap-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-8 w-full" />
              </div>
            </div>
          )}
          {!isLoading && <EvmInfo evmBlocks={evmBlocks} stakingApr={ethereumApr} />}
          {!isLoading && <EvmCongestion evmBlocks={evmBlocks} />}
        </div>
      </div>
    </div>
  );
}
