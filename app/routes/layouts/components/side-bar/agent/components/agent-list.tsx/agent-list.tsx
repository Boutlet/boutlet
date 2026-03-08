import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { ScrollArea } from '~/components/ui/scroll-area';
import useQueries from '~/hooks/use-queries';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import { type AgentTool, useAgentStore } from '~/stores/use-agent-store';

import { TMP_AGENTS, TMP_INACTIVE_AGENTS } from '../../data/tmp-agents';
import AgentListHeader from './agent-list-header';
import AgentListItem from './components/agent-list-item';

export default function AgentList() {
  const agentStore = useAgentStore();
  const [, setQueries] = useQueries<{ agent?: string; tool?: AgentTool }>();

  // * 스크롤 제어
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // useEffect(() => {
  //   if (scrollRef.current) {
  //     scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  //   }
  // }, [aiMessages]);

  const handleAgentClick = (ag: Erc8004Agent, tool: AgentTool) => {
    flushSync(() => {
      // if (scrollRef.current) {
      //   setListScroll(feedTab, scrollRef.current.scrollTop);
      // }
      agentStore.setAgent(ag);
      agentStore.setTool(tool);
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('agent', ag.id);
        params.set('tool', tool);
        return params;
      });
    });
  };

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100dvh)] shrink grow d:h-[calc(100vh-500px)]"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <AgentListHeader
          className={cn('border-b border-border transition-[border-bottom] duration-75', {
            'border-border': scrolled,
          })}
        />
        <div className="flex flex-col gap-6 px-2 pt-6 pb-8 @lg:px-3 @xl:px-4 @2xl:px-5">
          {/* LIVE */}
          <div className="flex flex-col gap-1">
            <div className="ml-2 flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground/70">LIVE</h2>
            </div>
            {TMP_AGENTS.map((agent) => (
              <AgentListItem
                key={agent.id}
                agent={agent}
                onAgentClick={handleAgentClick}
              />
            ))}
          </div>

          {/* OFFLINE */}
          <div className="flex flex-col gap-1">
            <div className="ml-2 flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground/70">OFFLINE</h2>
            </div>
            {TMP_INACTIVE_AGENTS.map((agent) => (
              <AgentListItem
                key={agent.id}
                agent={agent}
                onAgentClick={handleAgentClick}
              />
            ))}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
