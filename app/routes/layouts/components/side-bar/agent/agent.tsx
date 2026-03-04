import { memo, useEffect, useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import useAi from '~/hooks/use-ai/use-ai';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import AgentList from './components/agent-list.tsx/agent-list';
import AgentListHeader from './components/agent-list.tsx/agent-list-header';

interface Props {
  ai?: ReturnType<typeof useAi>;
}

export default memo(function Agent({ ai: _ai }: Props) {
  const { t: _t } = useRootLoaderData();

  // * 스크롤 제어
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // useEffect(() => {
  //   if (scrollRef.current) {
  //     scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  //   }
  // }, [aiMessages]);

  // ? Debug
  useEffect(() => {
    // console.log('translatedThoughts', translatedThoughts);
  }, []);

  return (
    <div className="flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100vh-500px)] shrink grow"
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
        <div className="px-3 pt-3 pb-8">
          <AgentList />
        </div>
      </ScrollArea>
    </div>
  );
});
