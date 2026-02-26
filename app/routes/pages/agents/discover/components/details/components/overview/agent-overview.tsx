import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import AgentPlatformScore from './components/agent-platform-score';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentOverview({ agent }: Props) {
  return (
    <div>
      <AgentPlatformScore agent={agent} className="pt-2" />
    </div>
  );
}
