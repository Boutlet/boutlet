import { AnimatePresence, motion } from 'motion/react';
import { memo } from 'react';
import { TfiShiftLeftAlt, TfiShiftRightAlt } from 'react-icons/tfi';

import FillBookmark from '~/components/motion/icons/fill-bookmark';
// import AiSparkle from '~/components/svg/ai-sparkle.svg?react';
// import AiSparkleFill from '~/components/svg/ai-sparkle-fill.svg?react';
import AddSquare from '~/components/svg/add-square.svg?react';
import Bell from '~/components/svg/bell.svg?react';
import BellFill from '~/components/svg/bell-fill.svg?react';
import Message from '~/components/svg/feed.svg?react';
import MessageFill from '~/components/svg/feed-fill.svg?react';
// import LazyImage from '~/components/ui/lazy-image';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Button } from '~/components/ui/button';
import { Kbd } from '~/components/ui/kbd';
import { Separator } from '~/components/ui/separator';
import {
  SideTab,
  SideTabIndicator,
  SideTabList,
  SideTabPanel,
  SideTabs,
} from '~/components/ui/side-tabs';
import { Toggle } from '~/components/ui/toggle';
import { ToggleGroup } from '~/components/ui/toggle-group';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import type { AlertsType } from '~/hooks/use-alerts/types/alerts';
import { ResizeHandle } from '~/hooks/use-resizable';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
// import { useAgentStore } from '~/stores/use-agent-store';
import {
  SideBarPosition,
  SideBarTab,
  useSideBarStore,
} from '~/stores/use-side-bar-store';

// import Agent from './agent/agent';
import Alerts from './alerts/alerts';
import JoinedChannels from './components/joined-channels';
import Feed from './feed/feed';

interface Props {
  tab: SideBarTab | null;
  position: SideBarPosition;
  onTabChange: (tab: SideBarTab | null) => void;
  onPositionChange: (position: SideBarPosition) => void;
  panelWidth: number;
  isResizing: boolean;
  onResize: (e: MouseEvent) => void;
  alerts: AlertsType;
}

export default memo(function SideBar({
  tab,
  position,
  onTabChange,
  onPositionChange,
  panelWidth,
  isResizing,
  onResize,
  alerts,
}: Props) {
  const { t } = useRootLoaderData();
  // const agentStore = useAgentStore();

  const { setWritePostOpen, setChannelOpen } = useSideBarStore();

  const handleNoteDialogOpen = () => {
    setWritePostOpen(true);
  };
  const handleChannelDialogOpen = () => {
    setChannelOpen(true);
  };

  return (
    <section
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden shrink-0 bg-background d:block',
      )}
    >
      <SideTabs value={tab} position={position}>
        {/* 탭 패널 */}
        <div className="z-50 flex transform transition-transform duration-75 ease-out">
          {position === SideBarPosition.RIGHT && tab && (
            <ResizeHandle isResizing={isResizing} onMouseDown={onResize} />
          )}
          <div style={{ width: tab ? panelWidth : '0px' }}>
            <AnimatePresence mode="wait" initial={true}>
              <motion.div
                key={tab}
                initial={{ opacity: 0, filter: 'blur(5px)' }}
                animate={{
                  opacity: 1,
                  filter: 'blur(0px)',
                  transition: {
                    opacity: { duration: 0.15 },
                    filter: { duration: 0.2 },
                  },
                }}
                className="h-full will-change-[opacity,filter]"
              >
                <SideTabPanel value={SideBarTab.FEED} className="p-0">
                  <Feed />
                </SideTabPanel>
                {/* <SideTabPanel value={SideBarTab.AI} className="p-0">
                  <Agent />
                </SideTabPanel> */}
                <SideTabPanel value={SideBarTab.ALERT} className="p-0">
                  <Alerts alerts={alerts} />
                </SideTabPanel>
              </motion.div>
            </AnimatePresence>
          </div>
          {position === SideBarPosition.LEFT && tab && (
            <ResizeHandle isResizing={isResizing} onMouseDown={onResize} />
          )}
        </div>

        <div
          className={cn(
            'z-60 flex h-full flex-col items-center justify-between bg-background',
            {
              'border-l': position === SideBarPosition.RIGHT,
              'border-r': position === SideBarPosition.LEFT,
            },
          )}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            {/* 탭 리스트 */}
            <SideTabList className="mx-2 my-4">
              <TooltipProvider delay={200}>
                {/* 피드 탭 */}
                <Tooltip>
                  <TooltipTrigger
                    onClick={() => onTabChange(SideBarTab.FEED)}
                    render={(props) => (
                      <SideTab value={SideBarTab.FEED} {...props}>
                        {tab === SideBarTab.FEED ? (
                          <MessageFill className="h-6 w-6 p-px pb-0 text-foreground" />
                        ) : (
                          <Message className="h-6 w-6 p-px pb-0" />
                        )}
                      </SideTab>
                    )}
                  />
                  <TooltipContent
                    side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                    className="flex items-center gap-2"
                  >
                    <b className="text-base font-semibold">{t.sideBar.feed.tooltip}</b>
                    <Kbd>F2</Kbd>
                  </TooltipContent>
                </Tooltip>

                {/* <Tooltip>
                <TooltipTrigger
                  onClick={() => onTabChange(SideBarTab.AI)}
                  render={(props) => (
                    <SideTab value={SideBarTab.AI} {...props}>
                      {agentStore.agent ? (
                        <LazyImage
                          src={agentStore.agent.image}
                          alt={agentStore.agent.name || 'AI'}
                          className={cn('size-6 rounded-lg', {
                            'opacity-50': tab !== SideBarTab.AI,
                          })}
                        />
                      ) : tab === SideBarTab.AI ? (
                        <AiSparkleFill className="h-6 w-6 p-px text-foreground" />
                      ) : (
                        <AiSparkle className="h-6 w-6 p-px" />
                      )}
                    </SideTab>
                  )}
                />
                <TooltipContent
                  side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                  className="flex items-center gap-2"
                >
                  <b className="text-base font-semibold">
                    {agentStore.agent?.name
                      ? agentStore.agent.name
                      : t.sideBar.ai.tooltip}
                  </b>
                  <Kbd>F3</Kbd>
                </TooltipContent>
              </Tooltip> */}

                {/* 알림 탭 */}
                <Tooltip>
                  <TooltipTrigger
                    onClick={() => onTabChange(SideBarTab.ALERT)}
                    render={(props) => (
                      <SideTab value={SideBarTab.ALERT} className="relative" {...props}>
                        {tab === SideBarTab.ALERT ? (
                          <BellFill className="h-6 w-6 p-px text-foreground" />
                        ) : (
                          <Bell className="h-6 w-6 p-px" />
                        )}
                        {/* <div className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-info p-0.5">
                        {alerts.unreadNotificationsCount > 0 && (
                          <div className="text-center text-[10px] leading-2.5 tracking-tight text-info-foreground">
                            {alerts.unreadNotificationsCount > 100
                              ? '100+'
                              : alerts.unreadNotificationsCount}
                          </div>
                        )}
                      </div> */}
                        <div className="absolute top-1.25 right-1.25">
                          {alerts.unreadNotificationsCount > 0 && (
                            <span className="flex size-1.75 rounded-full bg-brand" />
                          )}
                        </div>
                      </SideTab>
                    )}
                  />
                  <TooltipContent
                    side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                    className="flex items-center gap-2"
                  >
                    <b className="text-base font-semibold">{t.sideBar.alerts.tooltip}</b>
                    <Kbd>F4</Kbd>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <SideTabIndicator />
            </SideTabList>

            <div className="mb-1 w-full px-3">
              <Separator className="w-full" />
            </div>

            {/* 사이드바 도구 */}
            <div className="flex flex-col items-center justify-center gap-2">
              <TooltipProvider delay={200}>
                {/* 포스트 작성 */}
                <Tooltip>
                  <TooltipTrigger
                    render={(props) => (
                      <Button
                        {...props}
                        variant="ghost"
                        onClick={handleNoteDialogOpen}
                        className="size-10 gap-1.75 text-sm tracking-tight text-accent-foreground/80 hover:text-accent-foreground"
                      >
                        <PenPost className="size-5.5" />
                      </Button>
                    )}
                  />
                  <TooltipContent
                    side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                    className="text-sm font-medium"
                  >
                    {t.sideBar.tools.writePost}
                  </TooltipContent>
                </Tooltip>

                {/* 북마크 시트 열기 */}
                <Tooltip>
                  <TooltipTrigger
                    render={(props) => (
                      <Button
                        {...props}
                        variant="ghost"
                        onClick={handleChannelDialogOpen}
                        className="size-10 gap-1.75 text-sm tracking-tight text-accent-foreground/80 hover:text-accent-foreground"
                      >
                        <FillBookmark isFilled={false} className="size-5" />
                      </Button>
                    )}
                  />
                  <TooltipContent
                    side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                    className="text-sm font-medium"
                  >
                    북마크 리스트
                  </TooltipContent>
                </Tooltip>

                {/* 채널 추가 */}
                <Tooltip>
                  <TooltipTrigger
                    render={(props) => (
                      <Button
                        {...props}
                        variant="ghost"
                        onClick={handleChannelDialogOpen}
                        className="size-10 gap-1.75 text-sm tracking-tight text-accent-foreground/80 hover:text-accent-foreground"
                      >
                        <AddSquare className="size-5" />
                      </Button>
                    )}
                  />
                  <TooltipContent
                    side={position === SideBarPosition.RIGHT ? 'left' : 'right'}
                    className="text-sm font-medium"
                  >
                    {t.sideBar.tools.addNewChannel}
                  </TooltipContent>
                </Tooltip>

                {/* 가입한 채널 리스트 */}
                <JoinedChannels />
              </TooltipProvider>
            </div>
          </div>
          <div />

          {/* 툴바 이동 */}
          <ToggleGroup className="mb-4" defaultValue={[position]} multiple={false}>
            <TooltipProvider delay={200}>
              <Tooltip>
                <Toggle
                  key={`${SideBarPosition.LEFT}-${position}`}
                  className="px-auto size-6 min-w-6"
                  value={SideBarPosition.LEFT}
                  pressed={position === SideBarPosition.LEFT}
                  render={<TooltipTrigger />}
                  onClick={() => onPositionChange(SideBarPosition.LEFT)}
                  {...(position === SideBarPosition.LEFT && {
                    'aria-pressed': true,
                    'data-pressed': true,
                  })}
                >
                  <TfiShiftLeftAlt className="size-4 pl-1" />
                </Toggle>
                <TooltipContent className="flex flex-col gap-1.5 py-2">
                  <b className="text-sm font-normal">{t.sideBar.left}</b>
                  <div className="flex items-center gap-1.5">
                    <Kbd className="text-[8px] tracking-tighter">Shift</Kbd>+<Kbd>←</Kbd>
                  </div>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <Toggle
                  key={`${SideBarPosition.RIGHT}-${position}`}
                  className="px-auto size-6 min-w-6"
                  value={SideBarPosition.RIGHT}
                  pressed={position === SideBarPosition.RIGHT}
                  render={<TooltipTrigger />}
                  onClick={() => onPositionChange(SideBarPosition.RIGHT)}
                  {...(position === SideBarPosition.RIGHT && {
                    'aria-pressed': true,
                    'data-pressed': true,
                  })}
                >
                  <TfiShiftRightAlt className="size-4 pr-1" />
                </Toggle>
                <TooltipContent className="flex flex-col gap-1.5 py-2">
                  <b className="text-sm font-normal">{t.sideBar.right}</b>
                  <div className="flex items-center gap-1.5">
                    <Kbd className="text-[8px] tracking-tighter">Shift</Kbd>+<Kbd>→</Kbd>
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </ToggleGroup>
        </div>
      </SideTabs>
    </section>
  );
});
