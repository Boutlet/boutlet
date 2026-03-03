import { useMemo } from 'react';

import { LinkName } from '~/common/constants';
import { Badge } from '~/components/ui/badge';
import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import useAgentsDiscoverLoaderData from '~/routes/pages/agents/discover/hooks/use-agents-discover-loader-data';
import { formatTagKeyLabel } from '~/routes/pages/agents/utils/tags/tag-key-format';

import { useAgentDetailsStore } from '../../../stores/use-agent-details-store';
import CopyAddress from './agent-copy-address';
import ExternalLink from './agent-external-link';
import AgentInfoRow from './agent-info-row';

interface Props {
  agent: Erc8004Agent;
  className?: string;
}

export default function AgentUriInfo({ agent, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const { metadata } = useAgentDetailsStore();

  const links = useMemo(() => {
    const items: { name: LinkName; link: string }[] = [];
    if (agent.serviceNames.includes('web')) {
      const link = agent.services.find((s) => s.name.toLowerCase() === 'web')?.endpoint;
      if (link) items.push({ name: LinkName.WEBSITE, link });
    }
    if (agent.serviceNames.includes('twitter')) {
      const link = agent.services.find(
        (s) => s.name.toLowerCase() === 'twitter',
      )?.endpoint;
      if (link) items.push({ name: LinkName.X, link });
    }
    if (agent.serviceNames.includes('email')) {
      const link = agent.services.find((s) => s.name.toLowerCase() === 'email')?.endpoint;
      if (link) items.push({ name: LinkName.EMAIL, link });
    }
    return items;
  }, [agent.serviceNames, agent.services]);

  return (
    <div className={className}>
      <h2 className="mb-2 flex items-center gap-1.5 pl-1 text-lg font-medium text-foreground/80">
        {t.metadata.metadata}
      </h2>
      {!metadata && <AgentUriInfoSkeleton />}
      {metadata && (
        <div className="grid grid-cols-1 items-start gap-x-4 gap-y-1 rounded-lg border bg-accent/30 px-4 py-6 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] @2xl:gap-y-4 @2xl:px-4.5 @4xl:px-5">
          <AgentInfoRow label={t.metadata.name} className="mb-4 @2xl:mb-0">
            <p>{metadata?.name}</p>
          </AgentInfoRow>
          <AgentInfoRow label={t.metadata.type} className="mb-4 @2xl:mb-0">
            <ExternalLink>{metadata?.type}</ExternalLink>
          </AgentInfoRow>
          {metadata?.agentWallet && (
            <AgentInfoRow label={t.metadata.agentWallet} className="mb-4 @2xl:mb-0">
              <CopyAddress address={metadata.agentWallet} />
            </AgentInfoRow>
          )}
          {typeof metadata?.active === 'boolean' && (
            <AgentInfoRow label={t.metadata.active} className="mb-4 @2xl:mb-0">
              <p>
                {metadata?.active ? (
                  <Badge
                    className={cn('px-1.5 py-px', {
                      'border-positive/15 bg-positive/15 text-positive!': metadata.active,
                    })}
                    variant="secondary"
                  >
                    {t.words.active}
                  </Badge>
                ) : (
                  <Badge
                    className={cn('px-1.5 py-px', {
                      'border-negative/15 bg-negative/15 text-negative!':
                        !metadata.active,
                    })}
                    variant="secondary"
                  >
                    {t.words.inactive}
                  </Badge>
                )}
              </p>
            </AgentInfoRow>
          )}
          {typeof metadata?.x402Support === 'boolean' && (
            <AgentInfoRow label={t.metadata.x402Support} className="mb-4 @2xl:mb-0">
              <p>
                {metadata?.x402Support ? (
                  <Badge
                    className={cn('px-1.5 py-px', {
                      'border-positive/15 bg-positive/15 text-positive!':
                        metadata.x402Support,
                    })}
                    variant="secondary"
                  >
                    {t.metadata.supported}
                  </Badge>
                ) : (
                  <Badge
                    className={cn('px-1.5 py-px', {
                      'border-negative/15 bg-negative/15 text-negative!':
                        !metadata.x402Support,
                    })}
                    variant="secondary"
                  >
                    {t.metadata.notSupported}
                  </Badge>
                )}
              </p>
            </AgentInfoRow>
          )}
          {metadata?.serviceNames.includes('web') && (
            <AgentInfoRow label={t.metadata.website} className="mb-4 @2xl:mb-0">
              <ExternalLink>
                {links.find((link) => link.name === LinkName.WEBSITE)?.link}
              </ExternalLink>
            </AgentInfoRow>
          )}
          {metadata?.serviceNames.includes('twitter') && (
            <AgentInfoRow label="X.com" className="mb-4 @2xl:mb-0">
              <ExternalLink>
                {links.find((link) => link.name === LinkName.X)?.link}
              </ExternalLink>
            </AgentInfoRow>
          )}
          {metadata?.serviceNames.includes('email') && (
            <AgentInfoRow label={t.metadata.email} className="mb-4 @2xl:mb-0">
              <p className="whitespace-pre-wrap">
                {links.find((link) => link.name === LinkName.EMAIL)?.link}
              </p>
            </AgentInfoRow>
          )}
          <AgentInfoRow label={t.metadata.services} className="mb-4 @2xl:mb-0">
            <div className="flex flex-wrap gap-1.5">
              {metadata?.serviceNames
                // .filter(
                //   (serviceName) => !['web', 'twitter', 'email'].includes(serviceName),
                // )
                .map((serviceName) => (
                  <Badge key={serviceName} className="px-1.5 py-px" variant="secondary">
                    {serviceName.toUpperCase()}
                  </Badge>
                ))}
            </div>
          </AgentInfoRow>
          <AgentInfoRow label={t.metadata.supportedTrust} className="mb-4 @2xl:mb-0">
            <div className="flex flex-wrap gap-1.5">
              {metadata?.supportedTrustKeys.map((trustKey) => (
                <p key={trustKey} className="whitespace-pre-wrap">
                  <Badge key={trustKey} className="px-1.5 py-px" variant="secondary">
                    {formatTagKeyLabel(trustKey)}
                  </Badge>
                </p>
              ))}
            </div>
          </AgentInfoRow>
          <AgentInfoRow label={t.metadata.description}>
            <p className="whitespace-pre-wrap">{metadata?.description}</p>
          </AgentInfoRow>
        </div>
      )}
    </div>
  );
}

function AgentUriInfoSkeleton() {
  return (
    <div className="grid grid-cols-1 items-start gap-x-4 gap-y-1 rounded-lg bg-accent/30 px-4 py-6 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] @2xl:gap-y-4 @2xl:px-4.5 @4xl:px-5">
      {Array.from({ length: 8 }).map(() => (
        <>
          <Skeleton className="my-0.5 w-25 rounded-md bg-muted/80 not-last:h-5" />
          <Skeleton className="my-0.5 h-5 w-3/4 rounded-md bg-muted/80" />
        </>
      ))}
    </div>
  );
}
