import { memo } from 'react';

// import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';

import useAgentsDiscoverLoaderData from '../../../hooks/use-agents-discover-loader-data';

interface Props {
  agent: Erc8004Agent;
}

export default memo(function AgentBasicInfo({ agent: _agent }: Props) {
  const { t: _t } = useAgentsDiscoverLoaderData();

  return <div className="space-y-5 rounded-xl border px-4 py-5">test</div>;
});
