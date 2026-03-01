import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentReviews({ agent: _agent }: Props) {
  return <div className="min-h-100">reviews</div>;
}
