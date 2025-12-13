import { create } from 'zustand';

interface CryptoResearchMessage {
  assetId: string;
  assetSymbol: string;
  socialId: string;
  title: string;
  titleEn: string;
  titleKo: string;
  titleJa: string;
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
