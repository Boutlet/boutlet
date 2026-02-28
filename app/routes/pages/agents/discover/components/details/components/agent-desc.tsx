import { memo } from 'react';

import { Language } from '~/common/config';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

// import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';
import { useAgentDetailsStore } from '../stores/use-agent-details-store';

interface Props {
  agent: Erc8004Agent;
  className?: string;
}

export default memo(function AgentDesc({ agent, className }: Props) {
  // const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const [description] = useCachedTranslate(
    agent.description,
    language !== Language.EN && language,
  );

  const { parsedServices } = useAgentDetailsStore();

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex flex-wrap gap-1.5">
        {/* <span
          className={cn(
            'inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70',
            {
              'bg-positive/10 text-positive': agent.active,
              'bg-negative/10 text-negative': !agent.active,
            },
          )}
        >
          {agent.active ? t.words.active : t.words.inactive}
        </span> */}
        {parsedServices?.domainsSummary.slice(0, 6).map((domain) => (
          <span
            key={domain}
            className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
          >
            <TranslatedDomain domain={domain} />
          </span>
        ))}
        {/* {agent.x402Support && (
          <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
            {t.serviceNames.x402}
          </span>
        )}
        {agent.serviceNames.map((serviceName) => (
          <span
            key={serviceName}
            className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
          >
            {t.serviceNames[serviceName] || cs(serviceName.replace('-', ' '))}
          </span>
        ))} */}
      </div>
      <div>
        <PreviewCard>
          <PreviewCardTrigger
            render={(props) => (
              <p
                {...props}
                className="mt-2 line-clamp-5 hidden text-sm text-muted-foreground @4xl:[display:-webkit-box]"
              >
                {description}
              </p>
            )}
          />
          <PreviewCardContent className="min-w-120 p-6">
            <p className="text-[15px]">{description}</p>
          </PreviewCardContent>
        </PreviewCard>
        <p className="mt-2 block text-sm text-muted-foreground @4xl:hidden">
          {description}
        </p>
      </div>
    </div>
  );
});

function TranslatedDomain({ domain }: { domain: string }) {
  const [language] = useLanguage();

  const translatedDomain = useCachedTranslate(
    domain,
    language !== Language.EN && language,
  );

  return <span>{translatedDomain}</span>;
}
