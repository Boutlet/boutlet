import type { Social } from '@prisma/client';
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
  updatedSocials: Social[];
  handleAddUpdatedSocials: (socials: Social[]) => void;
}

export const useStreamStore = create<StreamStore>((set) => ({
  cryptoResearches: [],
  handleAddCryptoResearch: (research) =>
    set((state) => ({
      cryptoResearches: [research, ...state.cryptoResearches],
    })),
  updatedSocials: [],
  handleAddUpdatedSocials: (socials) =>
    set((state) => ({
      updatedSocials: [...state.updatedSocials, ...socials],
    })),
}));
