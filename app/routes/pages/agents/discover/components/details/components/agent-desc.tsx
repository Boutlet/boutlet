import { memo } from 'react';

import { Language } from '~/common/config';
import { useLanguage } from '~/hooks/use-language';
import { useCachedTranslate } from '~/hooks/use-translate/use-cached-translate';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentDesc({ agent }: Props) {
  const [language] = useLanguage();
  const [description] = useCachedTranslate(
    agent.description,
    language !== Language.EN && language,
  );

  return <p className="line-clamp-10 text-sm text-foreground/70">{description}</p>;
});
