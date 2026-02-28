import { create } from 'zustand';

import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import type { Erc8004Feedback } from '~/lib/warehouse/types/warehouse-feedback';
import type { ParsedCapabilities } from '~/routes/pages/agents/utils/agent-services-parser/parser.types';

export enum DetailsTab {
  OVERVIEW = 'overview',
  SERVICES = 'services',
  REVIEWS = 'reviews',
  METADATA = 'metadata',
}

// * AgentDetails Store
interface AgentDetailsStore {
  agent: Erc8004Agent | null;
  setAgent: (agent: Erc8004Agent | null) => void;
  parsedServices: ParsedCapabilities | null;
  setParsedServices: (parsed: ParsedCapabilities | null) => void;
  detailsTab: DetailsTab;
  setDetailsTab: (tab: DetailsTab) => void;
  latestComments: Erc8004Feedback[] | null;
  setLatestComments: (comments: Erc8004Feedback[] | null) => void;
  latestFeedbacks: Erc8004Feedback[] | null;
  setLatestFeedbacks: (feedbacks: Erc8004Feedback[] | null) => void;
}

export const useAgentDetailsStore = create<AgentDetailsStore>((set) => ({
  agent: null,
  setAgent: (agent) => set(() => ({ agent })),
  parsedServices: null,
  setParsedServices: (parsed) => set(() => ({ parsedServices: parsed })),
  detailsTab: DetailsTab.OVERVIEW,
  setDetailsTab: (tab) => set(() => ({ detailsTab: tab })),
  latestComments: null,
  setLatestComments: (comments) => set(() => ({ latestComments: comments })),
  latestFeedbacks: null,
  setLatestFeedbacks: (feedbacks) => set(() => ({ latestFeedbacks: feedbacks })),
}));
