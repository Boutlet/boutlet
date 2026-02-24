import { memo } from 'react';

import { Language } from '~/common/config';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import { cs } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentDesc({ agent }: Props) {
  const { t } = useAgentsDiscoverLoaderData();
  const [language] = useLanguage();
  const [description] = useCachedTranslate(
    agent.description,
    language !== Language.EN && language,
  );

  return (
    <div className="space-y-3">
      {(agent.x402Support || agent.supportedTrustKeys?.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {agent.x402Support && (
            <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
              {t.serviceNames.x402}
            </span>
          )}
          {agent.supportedTrustKeys.map((trustKey) => (
            <span
              key={trustKey}
              className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
            >
              {t.supportedTrust[trustKey] || cs(trustKey.replace('-', ' '))}
            </span>
          ))}
        </div>
      )}
      <PreviewCard>
        <PreviewCardTrigger
          render={(props) => (
            <p
              className="mt-2 text-sm text-muted-foreground @4xl:line-clamp-5"
              {...props}
            >
              {description}
            </p>
          )}
        />
        <PreviewCardContent className="min-w-120">
          <p>{description}</p>
        </PreviewCardContent>
      </PreviewCard>
    </div>
  );
});
