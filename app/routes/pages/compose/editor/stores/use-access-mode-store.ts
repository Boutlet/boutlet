import { create } from 'zustand';

import { PayableToken } from '~/common/config';
import { Network } from '~/common/network';

// * Access Mode Store
export interface AccessModeStore {
  open: boolean;
  setOpen: (open: boolean) => void;

  accessMode: 'FREE' | 'PREMIUM';
  setAccessMode: (accessMode: 'FREE' | 'PREMIUM') => void;

  network: Network;
  setNetwork: (network: Network) => void;

  price: number | null;
  setPrice: (price: number | null) => void;

  token: PayableToken;
  setToken: (token: PayableToken) => void;

  initialize: (
    settings: Pick<AccessModeStore, 'accessMode' | 'network' | 'price' | 'token'>,
  ) => void;
}

export const useAccessModeStore = create<AccessModeStore>((set, _get) => ({
  open: false,
  setOpen: (open) => set({ open }),

  accessMode: 'FREE',
  setAccessMode: (accessMode) => set({ accessMode }),

  network: Network.GIWA_SEPOLIA,
  setNetwork: (network) => set({ network }),

  price: null,
  setPrice: (price) => set({ price }),

  token: PayableToken.T_USDC,
  setToken: (token) => set({ token }),

  initialize: (settings) => set(settings),
}));
