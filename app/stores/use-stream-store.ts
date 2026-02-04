import { create } from 'zustand';

import type { ClientComment, ClientSocial } from '~/common/types/client-data.types';
import type { ClientNotification } from '~/hooks/use-alerts/types/alerts';

interface CryptoResearchMessage {
  assetId: string;
  assetSymbol: string;
  doc: ClientSocial;
}

// * Stream Store
interface StreamStore {
  cryptoResearches: CryptoResearchMessage[];
  handleAddCryptoResearch: (research: CryptoResearchMessage) => void;
  createdPosts: ClientSocial[];
  handleSetCreatedPosts: (posts: ClientSocial[]) => void;
  updatedSocials: { [id: string]: ClientSocial };
  handleSetUpdatedSocials: (socials: ClientSocial[]) => void;
  addedComments: { [socialId: string]: ClientComment[] };
  handleSetAddedComments: (data: { [socialId: string]: ClientComment[] }) => void;
  removedComments: { [socialId: string]: string[] };
  handleSetRemovedComments: (data: { [socialId: string]: string[] }) => void;
  updatedComments: { [socialId: string]: ClientComment[] };
  handleSetUpdatedComments: (data: { [socialId: string]: ClientComment[] }) => void;
  addedNotifications: ClientNotification[];
  handleSetAddedNotification: (data: ClientNotification[]) => void;
}

export const useStreamStore = create<StreamStore>((set) => ({
  cryptoResearches: [],
  handleAddCryptoResearch: (research) =>
    set((state) => ({
      cryptoResearches: [research, ...state.cryptoResearches],
    })),
  createdPosts: [],
  handleSetCreatedPosts: (posts) =>
    set(() => ({
      createdPosts: posts,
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
  updatedComments: {},
  handleSetUpdatedComments: (data) =>
    set(() => ({
      updatedComments: data,
    })),
  addedNotifications: [],
  handleSetAddedNotification: (data) =>
    set(() => ({
      addedNotifications: data,
    })),
}));
