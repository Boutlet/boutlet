import { memo } from 'react';

import { Language } from '~/common/config';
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
      <div className="flex flex-wrap gap-1.5">
        {agent.x402Support && (
          <span className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70">
            x402
          </span>
        )}
        {agent.serviceNames.map((serviceName) => (
          <span
            key={serviceName}
            className="inline-block rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] font-medium text-foreground/70"
          >
            {t.serviceNames[serviceName] || cs(serviceName)}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
});
