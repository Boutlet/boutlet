import { useEffect } from 'react';

import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import type { loader } from '~/routes/apis/agents/erc8004-metadata';

import { useAgentDetailsStore } from '../../stores/use-agent-details-store';
import AgentContractInfo from './components/agent-contract-info';
import AgentUriInfo from './components/agent-uri-info';

interface Props {
  agent: Erc8004Agent;
}

export default function AgentMetadata({ agent }: Props) {
  const { metadata, setMetadata } = useAgentDetailsStore();

  const { fetcher } = useEasyFetcher<typeof loader>((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data) {
      setMetadata(data);
    } else {
      setMetadata(null);
    }
  });
  useEffect(() => {
    setMetadata(null);
    if (agent) {
      fetcher.load(`/api/agents/erc8004/${agent.id}/metadata`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  // ? Debug
  useEffect(() => {
    // console.log('agent', agent);
    // console.log('metadata', metadata);
  }, [agent, metadata]);

  return (
    <div className="min-h-100">
      <AgentContractInfo agent={agent} className="pt-4" />
      <AgentUriInfo agent={agent} className="mt-6" />
    </div>
  );
}
