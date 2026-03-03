import { Badge } from '~/components/ui/badge';
import NetworkIcon from '~/components/ui/network-icon';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';

import CopyAddress, { CopyDataUri } from './agent-copy-address';
import ExternalLink from './agent-external-link';
import AgentInfoRow from './agent-info-row';

interface Props {
  agent: Erc8004Agent;
  className?: string;
}

export default function AgentContractInfo({ agent, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();

  return (
    <div className={className}>
      <h2 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
        {t.metadata.contract}
      </h2>
      <div className="grid grid-cols-1 items-start gap-x-4 gap-y-1 rounded-lg border bg-accent/30 px-4 py-6 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] @2xl:gap-y-4 @2xl:px-4.5 @4xl:px-5">
        <AgentInfoRow label={t.metadata.blockchain} className="mb-4 @2xl:mb-0">
          <div className="flex items-center gap-1.5">
            <NetworkIcon network={agent.network} className="size-4" />
            <p>{t.networks[agent.network]}</p>
          </div>
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.agentId} className="mb-4 @2xl:mb-0">
          <Badge className="px-1.5 py-px" variant="secondary">
            #{agent.agentTokenId}
          </Badge>
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.agentUri} className="mb-4 @2xl:mb-0">
          {agent.agentUri.startsWith('http') ? (
            <ExternalLink url={agent.agentUri}>
              {agent.agentUri.length > 200
                ? `${agent.agentUri.slice(0, 200)}...`
                : agent.agentUri}
            </ExternalLink>
          ) : agent.agentUri.startsWith('data:') ? (
            <CopyDataUri uri={agent.agentUri} />
          ) : (
            <p className="wrap-break-word whitespace-normal">
              {agent.agentUri.length > 200
                ? `${agent.agentUri.slice(0, 200)}...`
                : agent.agentUri}
            </p>
          )}
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.owner} className="mb-4 @2xl:mb-0">
          <CopyAddress address={agent.owner} />
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.identityRegistry} className="mb-4 @2xl:mb-0">
          <CopyAddress address={agent.identityRegistry} />
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.reputationRegistry} className="mb-4 @2xl:mb-0">
          <CopyAddress address={agent.reputationRegistry} />
        </AgentInfoRow>
        <AgentInfoRow label={t.metadata.timestamp}>
          <time>
            {getTimeAgo(agent.mintedAt, language)}
            <span className="ml-1.5">
              ({new Date(agent.mintedAt).toLocaleString(language)})
            </span>
          </time>
        </AgentInfoRow>
      </div>
    </div>
  );
}
