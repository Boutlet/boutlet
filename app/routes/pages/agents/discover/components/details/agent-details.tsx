import { useEffect, useRef } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/warehouse-agents.types';
import { CryptoDialog } from '~/routes/pages/markets/crypto/components/details/components/crypto-dialog';

import useAgentsDiscoverLoaderData from '../../hooks/use-agents-discover-loader-data';
import AgentDesc from './components/agent-desc';
import AgentIdentity from './components/agent-identity';
import AgentReviewSummary from './components/agent-review-summary';
import AgentScore from './components/agent-score';

interface Props {
  open: boolean;
  onClose?: () => void;
  agent?: Erc8004Agent;
  className?: string;
}

export default function AgentDetails({ open, onClose, agent, className }: Props) {
  const { t: _t } = useAgentsDiscoverLoaderData();

  // * 레이아웃 변경 감지하여 ScrollArea 강제 리플로우
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!contentRef.current || !viewportRef.current) return;
    const ro = new ResizeObserver(() => {
      const v = viewportRef.current!;
      v.dispatchEvent(new Event('scroll'));
    });
    ro.observe(contentRef.current);
    return () => ro.disconnect();
  }, []);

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
              <AgentReviewSummary agent={agent} />
              {agent.description && <AgentDesc agent={agent} />}
            </div>

            {/* @4xl미만: 내부스크롤 컨텐츠, @4xl이상: 우측 코인상세정보 */}
            <ScrollArea
              ref={viewportRef}
              className="h-[calc(100dvh-3rem-1px)] px-4 pt-4 t:h-[calc(100vh-var(--header-t-h)-6rem)] d:h-[calc(100vh-var(--header-d-h)-3rem)] @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24"
            >
              <div className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden">
                <AgentIdentity agent={agent} />
                <AgentScore agent={agent} />
                <AgentReviewSummary agent={agent} />
                {agent.description && <AgentDesc agent={agent} />}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
    </CryptoDialog>
  );
}
