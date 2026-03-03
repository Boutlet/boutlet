import { useEffect } from 'react';

import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';

import { useAgentDetailsStore } from '../../stores/use-agent-details-store';
import AgentServicesTree from './components/agent-services-tree';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentServices({ agent }: Props) {
  const { parsedServices } = useAgentDetailsStore();

  // ? Debug
  useEffect(() => {
    // console.log('agent', agent);
    // console.log('parsedServices', parsedServices);
  }, [agent, parsedServices]);

  return (
    <div className="min-h-150">
      <AgentServicesTree agent={agent} className="mt-2" />
    </div>
  );
}
