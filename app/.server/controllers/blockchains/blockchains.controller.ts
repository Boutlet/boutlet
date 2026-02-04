import { type LoaderFunctionArgs, redirect } from 'react-router';

import { localize } from '~/.server/lib/localization';
import { handleServerError, validateSearchParams } from '~/.server/lib/utils';
import type { ExplorerJson } from '~/.server/locales/types';
import {
  type EvmWalletHistoryLoader,
  evmWalletHistoryLoaderSchema,
} from '~/.server/schemas/blockchain';
import { getLidoApr } from '~/.server/services/blockchain/beacon.service';
import {
  getBitcoinDifficulty,
  getBitcoinHashrate,
  getBitcoinLatestBlocks,
  getBitcoinMempool,
  getBitcoinRecommendedFee,
} from '~/.server/services/blockchain/bitcoin.service';
import { getEvmLatestBlocks } from '~/.server/services/blockchain/evm.service';
import {
  moralisWalletHistory,
  moralisWalletStats,
} from '~/.server/services/moralis/moralis-wallet.service';
import { Network } from '~/common/network';

export const explorerPageLoader = async ({ request }: LoaderFunctionArgs) => {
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

export const blockchainPageLoader = async ({ request, params }: LoaderFunctionArgs) => {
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

export const evmPageLoader = async ({ request, params }: LoaderFunctionArgs) => {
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

export const evmAddressPageLoader = async ({ request, params }: LoaderFunctionArgs) => {
  const { network, address } = params;
  if (!network || !address) {
    redirect('/blockchains/explorer');
  }
  const t = await localize<ExplorerJson>(request, 'explorer');
  const walletHistory = moralisWalletHistory({
    address,
    network: network as Network,
  });
  const walletStats = moralisWalletStats({
    address,
    network: network as Network,
  });
  return {
    t,
    network: network as Network,
    address,
    walletHistory,
    walletStats,
  };
};

export const evmWalletHistoryLoader = async ({ request, params }: LoaderFunctionArgs) => {
  try {
    const { network, address } = params;
    if (!network || !address) {
      throw new Error('Invalid network or address');
    }
    const { order, limit, cursor } = validateSearchParams<EvmWalletHistoryLoader>(
      request,
      evmWalletHistoryLoaderSchema,
    );
    const walletHistory = await moralisWalletHistory({
      address,
      network: network as Network,
      order,
      limit,
      cursor,
    });
    return walletHistory;
  } catch (error) {
    return handleServerError(error);
  }
};
