import { create } from 'zustand';

export enum ChannelCreateStep {
  TOPIC = 'topic',
  FORM = 'form',
  MEMBERS = 'members',
}

// * Channel Store
export interface ChannelStore {
  dialogPage: 'search' | 'create';
  setDialogPage: (page: 'search' | 'create') => void;

  createStep: ChannelCreateStep;
  setCreateStep: (step: ChannelCreateStep) => void;
}

export const useChannelStore = create<ChannelStore>((set, _get) => ({
  dialogPage: 'search',
  setDialogPage: (page) => set({ dialogPage: page }),

  createStep: ChannelCreateStep.TOPIC,
  setCreateStep: (step) => set({ createStep: step }),
}));
