import { type LoaderFunctionArgs, redirect } from 'react-router';

import { Network } from '~/common/network';

import { localize } from '../lib/localization';
import type { ExplorerJson } from '../locales/types';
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

export const blockchainLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const network = params.network;
  const t = await localize<ExplorerJson>(request, 'explorer');
  return { t, network };
};

export const bitcoinLayoutLoader = async ({ request }: LoaderFunctionArgs) => {
  const recommendedFee = getBitcoinRecommendedFee();
  const t = await localize<ExplorerJson>(request, 'explorer');
  return {
    t,
    recommendedFee,
  };
};

export const bitcoinLoader = async ({ request }: LoaderFunctionArgs) => {
  const bitcoinBlocks = getBitcoinLatestBlocks();
  const bitcoinMempool = getBitcoinMempool();
  const bitcoinFee = getBitcoinRecommendedFee();
  const bitcoinHashrates = getBitcoinHashrate();
  const bitcoinDifficulty = getBitcoinDifficulty();
  const t = await localize<ExplorerJson>(request, 'explorer');
  return {
    t,
    bitcoinBlocks,
    bitcoinMempool,
    bitcoinFee,
    bitcoinHashrates,
    bitcoinDifficulty,
  };
};

export const evmLayoutLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { network } = params;
  if (!network || !(network in Network)) {
    redirect('/blockchains/explorer');
  }
  const evmBlocks = getEvmLatestBlocks(network as Network);
  const t = await localize<ExplorerJson>(request, 'explorer');
  return {
    t,
    network: network as Network,
    evmBlocks,
  };
};

export const evmLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { network } = params;
  if (!network || !(network in Network)) {
    redirect('/blockchains/explorer');
  }
  const evmBlocks = getEvmLatestBlocks(network as Network);
  const ethereumApr = network === 'ethereum' ? getLidoApr() : null;
  const t = await localize<ExplorerJson>(request, 'explorer');
  return {
    t,
    network: network as Network,
    evmBlocks,
    ethereumApr,
  };
};
