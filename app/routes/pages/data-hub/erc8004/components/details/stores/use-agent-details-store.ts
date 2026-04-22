import { create } from 'zustand';

import { OrderBy } from '~/common/constants';
import type {
  Erc8004Agent,
  Erc8004AgentMetadata,
} from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import type { Erc8004Feedback } from '~/lib/warehouse/types/erc8004/warehouse-feedback';
import type { ParsedCapabilities } from '~/routes/pages/data-hub/erc8004/utils/agent-services-parser/parser.types';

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
  feedbacks: Erc8004Feedback[] | null;
  setFeedbacks: (feedbacks: Erc8004Feedback[] | null) => void;
  addFeedbacks: (feedbacks: Erc8004Feedback[]) => void;
  feedbacksCursor: string | null;
  setFeedbacksCursor: (cursor: string | null) => void;
  feedbackOrderBy: OrderBy;
  setFeedbackOrderBy: (orderBy: OrderBy) => void;
  metadata: Erc8004AgentMetadata | null;
  setMetadata: (metadata: Erc8004AgentMetadata | null) => void;

  clear: () => void;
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
  feedbacks: null,
  setFeedbacks: (feedbacks) => set(() => ({ feedbacks })),
  addFeedbacks: (feedbacks) =>
    set((state) => ({
      feedbacks: state.feedbacks ? [...state.feedbacks, ...feedbacks] : feedbacks,
    })),
  feedbacksCursor: null,
  setFeedbacksCursor: (cursor) => set(() => ({ feedbacksCursor: cursor })),
  feedbackOrderBy: OrderBy.DESC,
  setFeedbackOrderBy: (orderBy) => set(() => ({ feedbackOrderBy: orderBy })),
  metadata: null,
  setMetadata: (metadata) => set(() => ({ metadata })),

  clear: () =>
    set(() => ({
      agent: null,
      parsedServices: null,
      detailsTab: DetailsTab.OVERVIEW,
      latestComments: null,
      latestFeedbacks: null,
      feedbacks: null,
      feedbacksCursor: null,
      feedbackOrderBy: OrderBy.DESC,
      metadata: null,
    })),
}));
