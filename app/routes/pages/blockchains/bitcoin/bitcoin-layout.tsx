import type { FeesRecommended } from '@mempool/mempool.js/lib/interfaces/bitcoin/fees';
import { useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  Outlet,
  useLoaderData,
} from 'react-router';

import { blockchainLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { bitcoinLayoutClientLoader } from '~/client/bitcoin.client';
import { hydrateData } from '~/lib/hydrate';

import BitcoinHeader from './components/bitcoin-header';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof bitcoinLayoutClientLoader>(
    args,
    bitcoinLayoutClientLoader,
  );
};
clientLoader.hydrate = true as const;

export default function BitcoinBlockPage() {
  const { recommendedFee: promiseRecommendedFee } = useLoaderData<typeof clientLoader>();
  const [recommendedFee, setRecommendedFee] = useState<FeesRecommended | null>(null);
  const [isLoadingFee, setIsLoadingFee] = useState(true);

  useEffect(() => {
    if (
      promiseRecommendedFee &&
      promiseRecommendedFee instanceof Promise &&
      isLoadingFee
    ) {
      promiseRecommendedFee
        .then((data) => {
          setRecommendedFee(data);
          setIsLoadingFee(false);
        })
        .catch((error) => {
          console.error('Error loading block:', error);
          setIsLoadingFee(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseRecommendedFee]);

  // ? Debug
  useEffect(() => {
    // console.log('recommendedFee', recommendedFee);
  }, [recommendedFee]);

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
