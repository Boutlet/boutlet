import type { LoaderFunctionArgs } from 'react-router';

import { Network } from '~/common/network';

import { localize } from '../lib/localization';
import { validateSearchParams } from '../lib/utils';
import type { ExplorerJson } from '../locales/types';
import { type BlockchainLoader, blockchainLoaderSchema } from '../schemas/blockchain';
import { getLidoApr } from '../services/blockchain/beacon.service';
import {
  getBitcoinDifficulty,
  getBitcoinHashrate,
  getBitcoinLatestBlocks,
  getBitcoinMempool,
  getBitcoinRecommendedFee,
} from '../services/blockchain/bitcoin.service';
import { getEvmLatestBlocks } from '../services/blockchain/evm.service';

export const explorerLoader = async ({ request }: LoaderFunctionArgs) => {
  const bitcoinBlocks = getBitcoinLatestBlocks();
  const ethereumBlocks = getEvmLatestBlocks(Network.ETHEREUM);
  const baseBlocks = getEvmLatestBlocks(Network.BASE);
  const bitcoinMempool = getBitcoinMempool();
  const bitcoinFee = getBitcoinRecommendedFee();
  const bitcoinHashrates = getBitcoinHashrate();
  const bitcoinDifficulty = getBitcoinDifficulty();
  const ethereumApr = getLidoApr();
  const t = await localize<ExplorerJson>(request, 'explorer');
  return {
    t,
    bitcoinBlocks,
    ethereumBlocks,
    baseBlocks,
    bitcoinMempool,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
    ethereumApr,
  };
};

export const blockchainLoader = async ({ request }: LoaderFunctionArgs) => {
  const { keyword } = validateSearchParams<BlockchainLoader>(
    request,
    blockchainLoaderSchema,
  );
  return { keyword };
};
