import type {
  ChannelJoinPolicy,
  ChannelPostingPolicy,
  ChannelVisibility,
} from '@prisma/client';
import { create } from 'zustand';

import type { ChannelCategory, ChannelTopic } from '~/common/channel';
import type { SafeAvatar } from '~/common/types/data.types';

export enum ChannelCreateStep {
  TOPIC = 'topic',
  CATEGORY = 'category',
  FORM = 'form',
  POLICY = 'policy',
}

// * Channel Store
export interface ChannelStore {
  dialogPage: 'search' | 'create';
  setDialogPage: (page: 'search' | 'create') => void;

  createStep: ChannelCreateStep;
  setCreateStep: (step: ChannelCreateStep) => void;

  selectedTopic: ChannelTopic | null;
  setSelectedTopic: (topic: ChannelTopic | null) => void;

  selectedCategories: ChannelCategory[];
  setSelectedCategories: (categories: ChannelCategory[] | null) => void;
  addSelectedCategory: (category: ChannelCategory) => void;
  removeSelectedCategory: (category: ChannelCategory) => void;

  channelName: string;
  setChannelName: (name: string) => void;

  channelDescription: string;
  setChannelDescription: (description: string) => void;

  channelAvatar: SafeAvatar | null;
  setChannelAvatar: (avatar: SafeAvatar | null) => void;

  channelVisibility: ChannelVisibility;
  setChannelVisibility: (visibility: ChannelVisibility) => void;

  channelPostingPolicy: ChannelPostingPolicy;
  setChannelPostingPolicy: (policy: ChannelPostingPolicy) => void;

  channelJoinPolicy: ChannelJoinPolicy;
  setChannelJoinPolicy: (policy: ChannelJoinPolicy) => void;

  clear: () => void;

  loginOpen: boolean;
  setLoginOpen: (open: boolean) => void;
}

export const useChannelStore = create<ChannelStore>((set, _get) => ({
  dialogPage: 'search',
  setDialogPage: (page) => set({ dialogPage: page }),

  createStep: ChannelCreateStep.TOPIC,
  setCreateStep: (step) => set({ createStep: step }),

  selectedTopic: null,
  setSelectedTopic: (topic) => set({ selectedTopic: topic }),

  selectedCategories: [],
  setSelectedCategories: (categories) => set({ selectedCategories: categories }),
  addSelectedCategory: (category) =>
    set((state) => ({ selectedCategories: [...state.selectedCategories, category] })),
  removeSelectedCategory: (category) =>
    set((state) => ({
      selectedCategories: state.selectedCategories.filter((c) => c !== category),
    })),

  channelName: '',
  setChannelName: (name) => set({ channelName: name }),

  channelDescription: '',
  setChannelDescription: (description) => set({ channelDescription: description }),

  channelAvatar: null,
  setChannelAvatar: (avatar) => set({ channelAvatar: avatar }),

  channelVisibility: 'PUBLIC',
  setChannelVisibility: (visibility) => set({ channelVisibility: visibility }),

  channelPostingPolicy: 'MEMBERS_ONLY',
  setChannelPostingPolicy: (policy) => set({ channelPostingPolicy: policy }),

  channelJoinPolicy: 'OPEN',
  setChannelJoinPolicy: (policy) => set({ channelJoinPolicy: policy }),

  clear: () =>
    set({
      dialogPage: 'search',
      createStep: ChannelCreateStep.TOPIC,
      selectedTopic: null,
      selectedCategories: [],
      channelName: '',
      channelDescription: '',
      channelAvatar: null,
    }),

  loginOpen: false,
  setLoginOpen: (open) => set({ loginOpen: open }),
}));
