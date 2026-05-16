import { create } from 'zustand';

import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

export enum AgentTool {
  CHAT = 'chat',
  GEN_CONTENT = 'gen-content',
}

// * Agent Store
export interface AgentStore {
  agent: Erc8004Agent | null;
  setAgent: (agent: Erc8004Agent | null) => void;
  tool: AgentTool | null;
  setTool: (tool: AgentTool | null) => void;
}

export const useAgentStore = create<AgentStore>((set, _get) => ({
  agent: null,
  setAgent: (agent) => set({ agent }),
  tool: null,
  setTool: (tool) => set({ tool }),
}));
