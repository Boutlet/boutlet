import { useEffect } from 'react';

import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import { CryptoDialog } from '~/routes/pages/markets/crypto/components/details/components/crypto-dialog';

import useAgentsDiscoverLoaderData from '../../hooks/use-agents-discover-loader-data';
// import AgentBasicInfo from './components/agent-basic-info';
import AgentDesc from './components/agent-desc';
import AgentIdentity from './components/agent-identity';
import AgentScore from './components/agent-score';

interface Props {
  open: boolean;
  onClose?: () => void;
  agent?: Erc8004Agent;
  className?: string;
}

export default function AgentDetails({ open, onClose, agent, className }: Props) {
  const { t: _t } = useAgentsDiscoverLoaderData();

  // ? Debug
  useEffect(() => {
    // console.log('agent', agent);
  }, [agent]);

  return (
    <CryptoDialog open={open} onClose={onClose}>
      <div className={cn('@container relative h-full w-full', className)}>
        {agent && (
          <div className="grid h-full w-full grid-cols-1 overflow-hidden @4xl:grid-cols-[auto_1fr] @4xl:gap-8 @8xl:gap-14 @9xl:gap-24">
            {/* @4xl이상: 좌측 기본정보 */}
            <div className="mt-6 hidden flex-col gap-4 pl-4 @4xl:flex @4xl:w-100 @6xl:mt-8 @6xl:w-106 @6xl:pl-8 @8xl:w-126 @8xl:pl-24">
              <AgentIdentity agent={agent} />
              <AgentScore agent={agent} />
              {/* <AgentBasicInfo agent={agent} /> */}
              {agent.description && <AgentDesc agent={agent} />}
            </div>
          </div>
        )}
      </div>
    </CryptoDialog>
  );
}
