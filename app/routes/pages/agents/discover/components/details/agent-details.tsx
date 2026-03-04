import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import { ScrollArea } from '~/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { scrollToInstant } from '~/lib/scroll';
import { cn } from '~/lib/utils';
import type { Erc8004Agent } from '~/lib/warehouse/types/erc8004/warehouse-agents.types';
import type { loader } from '~/routes/apis/agents/erc8004-feedbacks-list';
import { CryptoDialog } from '~/routes/pages/markets/crypto/components/details/components/crypto-dialog';

import { parseAgentServices } from '../../../utils/agent-services-parser/agent-services-parser';
import useAgentsDiscoverLoaderData from '../../hooks/use-agents-discover-loader-data';
import AgentDesc from './components/agent-desc';
import AgentIdentity from './components/agent-identity';
import AgentReviewSummary from './components/agent-review-summary';
import AgentScore from './components/agent-score';
import AgentMetadata from './components/metadata/agent-metadata';
import AgentOverview from './components/overview/agent-overview';
import AgentReviews from './components/reviews/agent-reviews';
import AgentServices from './components/services/agent-services';
import { DetailsTab, useAgentDetailsStore } from './stores/use-agent-details-store';

interface Props {
  open: boolean;
  onClose?: () => void;
  agent?: Erc8004Agent;
  className?: string;
}

export default function AgentDetails({ open, onClose, agent, className }: Props) {
  const { t } = useAgentsDiscoverLoaderData();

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
  const [scrolled, setScrolled] = useState(false);

  // * 상세 정보 탭
  const store = useAgentDetailsStore();
  // const { fetcher: latestCommentsFetcher } = useEasyFetcher<typeof loader>((data) => {
  //   if ('error' in data) return console.error(data.error.message);
  //   if (data.items) {
  //     store.setLatestComments(data.items);
  //   }
  // });
  const { fetcher: latestFeedbacksFetcher } = useEasyFetcher<typeof loader>((data) => {
    if ('error' in data) return console.error(data.error.message);
    if (data.items) {
      document.startViewTransition(() => {
        store.setLatestFeedbacks(data.items);
      });
    }
  });
  useEffect(() => {
    if (agent) {
      store.setAgent(agent);
      store.setParsedServices(parseAgentServices(agent.services));
      // latestCommentsFetcher.load(
      //   `/api/agents/erc8004/${agent.id}/feedbacks?limit=10&includeComment=true`,
      // );
      latestFeedbacksFetcher.load(`/api/agents/erc8004/${agent.id}/feedbacks?limit=10`);
    } else {
      store.clear();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  // * 스크롤 제어
  const anchorRef = useRef<HTMLDivElement>(null);
  const desiredTabBarOffsetRef = useRef<number | null>(null);
  const replayCountersRef = useRef<Record<string, number>>({});
  const handleTabChange = (next: string) => {
    const viewport = viewportRef.current;
    const anchor = anchorRef.current;
    const anchorHeight = anchor?.getBoundingClientRect().height ?? 0;
    if (viewport && anchorHeight) {
      desiredTabBarOffsetRef.current = anchorHeight;
    } else {
      desiredTabBarOffsetRef.current = null;
    }
    replayCountersRef.current[next] = (replayCountersRef.current[next] ?? 0) + 1;
    store.setDetailsTab(next as DetailsTab);
  };
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const desired = desiredTabBarOffsetRef.current;
    if (!viewport) return;
    if (desired == null) {
      scrollToInstant(viewport, 0);
      return;
    }
    // iOS Safari 대비: 레이아웃 반영 타이밍 때문에 rAF 2번이 안정적
    if (Math.abs(desired) > 0.5) {
      scrollToInstant(viewport, desired + 32);
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (Math.abs(desired) > 0.5) {
          document.startViewTransition(() => {
            scrollToInstant(viewport, desired + 32);
          });
        }
        // 1회 적용 후 초기화 (다음 탭 변경 때 다시 기록)
        desiredTabBarOffsetRef.current = null;
      });
    });
  }, [store.detailsTab]);

  useEffect(() => {
    if (open) {
      store.setDetailsTab(DetailsTab.OVERVIEW);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

            {/* @4xl미만: 내부스크롤 컨텐츠, @4xl이상: 우측 상세정보 */}
            <ScrollArea
              ref={viewportRef}
              className="h-[calc(100dvh-3rem-1px)] px-4 pt-0 pb-12 t:h-[calc(100vh-var(--header-t-h)-6rem)] t:pt-4 t:pb-0 d:h-[calc(100vh-var(--header-d-h)-3rem)] @2xl:mt-6 @4xl:pr-8 @4xl:pl-0 @8xl:pr-24"
              onScroll={(e) => {
                if (e.currentTarget.scrollTop > 8 && !scrolled) {
                  setScrolled(true);
                } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
                  setScrolled(false);
                }
              }}
            >
              {/* @4xl미만 기본정보 디스플레이 */}
              <div
                ref={anchorRef}
                className="mb-8 flex flex-col gap-4 pt-4 @2xl:pt-0 @4xl:hidden"
              >
                <AgentIdentity agent={agent} />
                <AgentScore agent={agent} />
                <AgentReviewSummary agent={agent} />
              </div>

              {/* 상세정보 탭 */}
              <div className="min-w-0">
                <Tabs
                  defaultValue={DetailsTab.OVERVIEW}
                  value={store.detailsTab}
                  onValueChange={handleTabChange}
                  variant="capsule-underline"
                >
                  <div
                    className={cn(
                      'sticky top-0 z-10 flex w-full flex-col justify-between gap-4 border-b border-transparent bg-background @2xl:flex-row @2xl:items-center @4xl:items-end',
                      { 'border-border': scrolled },
                    )}
                  >
                    <TabsList
                      className={cn('z-10 w-full')}
                      indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
                    >
                      {Object.values(DetailsTab).map((tab) => (
                        <TabsTrigger
                          key={tab}
                          value={tab}
                          className="min-h-8 text-sm tracking-tight data-active:text-primary/80 @6xl:text-base @6xl:tracking-normal"
                        >
                          {t.tabs[tab]}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>

                  {/* 상세정보 탭 내용 */}
                  <BlurFadeIn>
                    <TabsContent
                      value={DetailsTab.OVERVIEW}
                      key={DetailsTab.OVERVIEW}
                      className="pb-8"
                      keepMounted
                    >
                      <BlurFadeInPlayableContent
                        active={store.detailsTab === DetailsTab.OVERVIEW}
                        replayKey={replayCountersRef.current[DetailsTab.OVERVIEW] ?? 0}
                      >
                        <AgentOverview agent={agent} onTabChange={handleTabChange} />
                        {agent.description && (
                          <AgentDesc agent={agent} className="mt-8 block @4xl:hidden" />
                        )}
                      </BlurFadeInPlayableContent>
                    </TabsContent>
                    <TabsContent
                      value={DetailsTab.SERVICES}
                      key={DetailsTab.SERVICES}
                      className="pb-8"
                      keepMounted
                    >
                      <BlurFadeInPlayableContent
                        active={store.detailsTab === DetailsTab.SERVICES}
                        replayKey={replayCountersRef.current[DetailsTab.SERVICES] ?? 0}
                      >
                        <AgentServices agent={agent} />
                      </BlurFadeInPlayableContent>
                    </TabsContent>
                    <TabsContent
                      value={DetailsTab.REVIEWS}
                      key={DetailsTab.REVIEWS}
                      className="pb-8"
                      keepMounted
                    >
                      <BlurFadeInPlayableContent
                        active={store.detailsTab === DetailsTab.REVIEWS}
                        replayKey={replayCountersRef.current[DetailsTab.REVIEWS] ?? 0}
                      >
                        <AgentReviews agent={agent} />
                      </BlurFadeInPlayableContent>
                    </TabsContent>
                    <TabsContent
                      value={DetailsTab.METADATA}
                      key={DetailsTab.METADATA}
                      className="pb-8"
                      keepMounted
                    >
                      <BlurFadeInPlayableContent
                        active={store.detailsTab === DetailsTab.METADATA}
                        replayKey={replayCountersRef.current[DetailsTab.METADATA] ?? 0}
                      >
                        <AgentMetadata agent={agent} />
                      </BlurFadeInPlayableContent>
                    </TabsContent>
                  </BlurFadeIn>
                </Tabs>
              </div>
            </ScrollArea>
          </div>
        )}
      </div>
    </CryptoDialog>
  );
}
