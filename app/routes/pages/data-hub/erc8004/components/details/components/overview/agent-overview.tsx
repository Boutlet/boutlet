import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

import AgentCapabilities from './components/agent-capabilities';
import AgentLatestReviews from './components/agent-latest-reviews';
import AgentPlatformScore from './components/agent-platform-score';

interface Props {
  agent: Erc8004Agent;
  onTabChange: (tab: string) => void;
}

export default function AgentOverview({ agent, onTabChange }: Props) {
  return (
    <div>
      <AgentPlatformScore agent={agent} className="pt-2" />
      <AgentCapabilities agent={agent} onTabChange={onTabChange} className="mt-7" />
      <AgentLatestReviews agent={agent} onTabChange={onTabChange} className="mt-7" />
    </div>
  );
}
