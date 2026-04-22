import { create } from 'zustand';

import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';

// * Mobile Agents Filter Store
interface MobileAgentsFilterStore {
  open: boolean;
  handleOpenChange: (isOpen: boolean) => void;
  orderBy: OrderBy;
  handleOrderByChange: (orderBy: OrderBy) => void;
  keyword: string;
  handleKeywordChange: (text: string) => void;
  networks: Network[];
  handleNetworksChange: (networks: Network[]) => void;
  group: string | null;
  handleGroupChange: (group: string) => void;
}

export const useMobileAgentsFilterStore = create<MobileAgentsFilterStore>((set) => ({
  open: false,
  handleOpenChange: (isOpen) => set({ open: isOpen }),
  orderBy: OrderBy.VOLUME,
  handleOrderByChange: (orderBy) => set({ orderBy }),
  keyword: '',
  handleKeywordChange: (text) => set({ keyword: text }),
  networks: [],
  handleNetworksChange: (networks) => set({ networks }),
  group: null,
  handleGroupChange: (group) => set({ group }),
}));
