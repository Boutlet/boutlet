import { create } from 'zustand';

import type { ClientSocial } from '~/hooks/use-feed/types/feed';

interface CryptoResearchMessage {
  assetId: string;
  assetSymbol: string;
  doc: ClientSocial;
}

// * Stream Store
interface StreamStore {
  cryptoResearches: CryptoResearchMessage[];
  handleAddCryptoResearch: (research: CryptoResearchMessage) => void;
}

export const useStreamStore = create<StreamStore>((set) => ({
  cryptoResearches: [],
  handleAddCryptoResearch: (research) =>
    set((state) => ({
      cryptoResearches: [research, ...state.cryptoResearches],
    })),
}));
