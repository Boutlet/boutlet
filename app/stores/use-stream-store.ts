import { create } from 'zustand';

import type { ClientComment, ClientSocial } from '~/hooks/use-feed/types/feed';

interface CryptoResearchMessage {
  assetId: string;
  assetSymbol: string;
  doc: ClientSocial;
}

// * Stream Store
interface StreamStore {
  cryptoResearches: CryptoResearchMessage[];
  handleAddCryptoResearch: (research: CryptoResearchMessage) => void;
  updatedSocials: { [id: string]: ClientSocial };
  handleSetUpdatedSocials: (socials: ClientSocial[]) => void;
  addedComments: { [id: string]: ClientComment[] };
  handleSetAddedComments: (data: { [id: string]: ClientComment[] }) => void;
  removedComments: { [socialId: string]: string[] };
  handleSetRemovedComments: (data: { [socialId: string]: string[] }) => void;
}

export const useStreamStore = create<StreamStore>((set) => ({
  cryptoResearches: [],
  handleAddCryptoResearch: (research) =>
    set((state) => ({
      cryptoResearches: [research, ...state.cryptoResearches],
    })),
  updatedSocials: {},
  handleSetUpdatedSocials: (socials) =>
    set(() => ({
      updatedSocials: socials.reduce(
        (acc, social) => {
          acc[social.id] = social;
          return acc;
        },
        {} as { [id: string]: ClientSocial },
      ),
    })),
  addedComments: {},
  handleSetAddedComments: (data) =>
    set(() => ({
      addedComments: data,
    })),
  removedComments: {},
  handleSetRemovedComments: (data) =>
    set(() => ({
      removedComments: data,
    })),
}));
