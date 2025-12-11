import { create } from 'zustand';

interface CryptoResearchMessage {
  assetSymbol: string;
  assetId: string;
  title: string;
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
