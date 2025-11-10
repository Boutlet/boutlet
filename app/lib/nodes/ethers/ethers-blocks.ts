import type { JsonRpcProvider } from 'ethers';

export const evmLatestBlockNumber = async (provider: JsonRpcProvider) => {
  const blockNumber = await provider.getBlockNumber();
  return blockNumber;
};

export const evmGetBlock = async (
  provider: JsonRpcProvider,
  hashOrNumber: string | number,
) => {
  const block = await provider.getBlock(hashOrNumber);
  return block;
};

export const evmLatestBlocks = async (provider: JsonRpcProvider, limit: number = 10) => {
  const latestBlockNumber = await evmLatestBlockNumber(provider);
  const promises = Array.from({ length: limit }, (_, i) =>
    evmGetBlock(provider, latestBlockNumber - i),
  );
  const blocks = await Promise.all(promises);
  return blocks;
};

export const evmBlockWithTransactions = async (
  provider: JsonRpcProvider,
  hashOrNumber: string | number,
) => {
  const block = await provider.getBlock(hashOrNumber, true);
  return block;
};

export const evmTransaction = async (provider: JsonRpcProvider, hash: string) => {
  const transaction = await provider.getTransaction(hash);
  return transaction;
};

export const evmTxReceipt = async (provider: JsonRpcProvider, hash: string) => {
  const receipt = await provider.getTransactionReceipt(hash);
  return receipt;
};
