import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import AgentCapabilities from './components/agent-capabilities';
import AgentPlatformScore from './components/agent-platform-score';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentOverview({ agent }: Props) {
  return (
    <div>
      <AgentPlatformScore agent={agent} className="pt-2" />
      <AgentCapabilities agent={agent} className="mt-8" />
    </div>
  );
}
