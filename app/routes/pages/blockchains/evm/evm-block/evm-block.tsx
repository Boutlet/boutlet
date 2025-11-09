import { Block } from 'ethers';
import { useEffect, useState } from 'react';
import {
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
} from 'react-router';

import { blockchainLoader } from '~/.server/controllers/blockchains.controller';
import { control } from '~/.server/lib/utils';
import { evmBlockClientLoader } from '~/client/evm.client';
import { hydrateData } from '~/lib/hydrate';
import { mergeMeta } from '~/lib/meta';

export const loader = async (args: LoaderFunctionArgs) => {
  return control(blockchainLoader, args);
};

export const clientLoader = async (args: ClientLoaderFunctionArgs) => {
  return hydrateData<typeof loader, typeof evmBlockClientLoader>(
    args,
    evmBlockClientLoader,
  );
};
clientLoader.hydrate = true as const;

export const meta: MetaFunction<typeof loader> = ({ data, matches }) => {
  return mergeMeta({ t: data.t, matches });
};

export default function EvmBlockPage() {
  const { /* t,  */ block: promiseBlock } = useLoaderData<typeof clientLoader>();
  const [block, setBlock] = useState<Block | null>(null);
  const [isLoadingBlock, setIsLoadingBlock] = useState(true);

  // * 데이터 로드
  useEffect(() => {
    if (promiseBlock && promiseBlock instanceof Promise) {
      promiseBlock
        .then((data) => {
          document.startViewTransition(() => {
            setBlock(data);
            setIsLoadingBlock(false);
          });
        })
        .catch((error) => {
          console.error(error);
          setIsLoadingBlock(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promiseBlock]);

  // ? Debug
  useEffect(() => {
    // console.log('block', block);
    // console.log('txs', txs);
  }, [block]);

  return (
    <div className="space-y-12">
      {isLoadingBlock && null}
      {!isLoadingBlock && block && (
        <div>
          <div>EVM Block {block.number}</div>
        </div>
      )}
    </div>
  );
}
