import { createContext, useContext } from 'react';
import type { Address } from 'viem';
import type { Connector } from 'wagmi';

export type ExternalWalletConnection = { address: Address; connector: Connector };
export type ExternalWalletActions = {
  ensureConnection: () => Promise<ExternalWalletConnection>;
  beginWalletRequest: (signal?: AbortSignal) => () => void;
};
export const ExternalWalletContext = createContext<ExternalWalletActions | null>(null);
export function useExternalWallet(): ExternalWalletActions {
  const context = useContext(ExternalWalletContext);
  if (!context) throw new Error('ExternalWalletProvider is missing');
  return context;
}
