import { AnimatePresence, motion } from 'motion/react';
import { memo } from 'react';

import { Language } from '~/common/config';
import AiSparkle from '~/components/svg/ai-sparkle.svg?react';
import AiSparkleFill from '~/components/svg/ai-sparkle-fill.svg?react';
import Bell from '~/components/svg/bell.svg?react';
import BellFill from '~/components/svg/bell-fill.svg?react';
import Message from '~/components/svg/feed.svg?react';
import MessageFill from '~/components/svg/feed-fill.svg?react';
import Home from '~/components/svg/home.svg?react';
import HomeFill from '~/components/svg/home-fill.svg?react';
import Profile from '~/components/svg/profile.svg?react';
import ProfileFill from '~/components/svg/profile-fill.svg?react';
import LazyImage from '~/components/ui/lazy-image';
import type { AiType } from '~/hooks/use-ai/types/ai';
import type { AlertsType } from '~/hooks/use-alerts/types/alerts';
import type { FeedType } from '~/hooks/use-feed/types/feed.types';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useAgentStore } from '~/stores/use-agent-store';
import { SideBarTab } from '~/stores/use-side-bar-store';

import Agent from './agent/agent';
import MobileAlerts from './alerts/mobile-alerts';
import MobileFeed from './feed/mobile-feed';
import MobileBarTab from './motion/mobile-bar-button';
import MobileBarLayout from './motion/mobile-bar-layout';
import MobileProfile from './profile/mobile-profile';

const HOME_WIDTH = {
  crypto: {
    [Language.EN]: 90,
    [Language.KO]: 98,
    [Language.JA]: 94,
  },
  discover: {
    [Language.EN]: 98,
    [Language.KO]: 80,
    [Language.JA]: 102,
  },
  collections: {
    [Language.EN]: 102,
    [Language.KO]: 86,
    [Language.JA]: 102,
  },
  explorer: {
    [Language.EN]: 90,
    [Language.KO]: 80,
    [Language.JA]: 102,
  },
  default: {
    [Language.EN]: 90,
    [Language.KO]: 80,
    [Language.JA]: 90,
  },
};

interface Props {
  tab: SideBarTab | null;
  onTabChange: (tab: SideBarTab | null) => void;
  ai: AiType;
  feed: FeedType;
  alerts: AlertsType;
}

export default memo(function MobileBar({ tab, onTabChange, feed, alerts }: Props) {
  const { t, pageName } = useRootLoaderData();
  const [language] = useLanguage();
  const agentStore = useAgentStore();

  return (
    <section
      className={cn(
        'fixed bottom-0 left-0 z-200 box-content h-12 w-full bg-background shadow-[0_-1px_5px_var(--border)] d:hidden dark:shadow-none',
        { 'h-dvh': tab },
      )}
    >
      <div
        className={cn('w-full flex-col justify-start pb-12 opacity-0', {
          'opacity-100': tab,
        })}
      >
        <AnimatePresence mode="wait" initial={true}>
          <motion.div
            key={tab}
            initial={{ opacity: 0, filter: 'blur(5px)' }}
            animate={{
              opacity: 1,
              filter: 'blur(0px)',
              transition: {
                opacity: { duration: 0.1 },
                filter: { duration: 0.15 },
              },
            }}
            className="h-full will-change-[opacity,filter]"
          >
            {tab === SideBarTab.FEED && <MobileFeed feed={feed} />}
            {tab === SideBarTab.AI && <Agent />}
            {tab === SideBarTab.ALERT && <MobileAlerts alerts={alerts} />}
            {tab === SideBarTab.PROFILE && <MobileProfile />}
          </motion.div>
        </AnimatePresence>
      </div>
      {/* 모바일 탭바 */}
      <MobileBarLayout
        className={cn(!tab && 'dark:border-t', { 'bg-input': tab === SideBarTab.AI })}
      >
        <MobileBarTab
          active={tab === null}
          activeWidth={HOME_WIDTH[pageName]?.[language] ?? HOME_WIDTH.default[language]}
          name={t.navigation[pageName]}
          onClick={() => onTabChange(null)}
        >
          {tab === null ? (
            <HomeFill className="h-6 w-6 p-px" />
          ) : (
            <Home className="h-6 w-6 p-px" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.FEED}
          activeWidth={language === 'en' ? 84 : language === 'ko' ? 76 : 84}
          name={t.sideBar.feed.tooltip}
          onClick={() => onTabChange(SideBarTab.FEED)}
        >
          {tab === SideBarTab.FEED ? (
            <MessageFill className="h-6 w-6 p-px" />
          ) : (
            <Message className="h-6 w-6 p-px" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.AI}
          name={t.sideBar.ai.tooltip}
          onClick={() => onTabChange(SideBarTab.AI)}
        >
          {agentStore.agent ? (
            <LazyImage
              src={agentStore.agent.image}
              alt={agentStore.agent.name || 'AI'}
              className={cn('size-6 rounded-lg', {
                'opacity-50': tab !== SideBarTab.AI,
              })}
            />
          ) : tab === SideBarTab.AI ? (
            <AiSparkleFill className="h-6 w-6 p-px" />
          ) : (
            <AiSparkle className="h-6 w-6 p-px" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.ALERT}
          activeWidth={language === 'en' ? 86 : language === 'ko' ? 78 : 86}
          name={t.sideBar.alerts.tooltip}
          onClick={() => onTabChange(SideBarTab.ALERT)}
          className="relative"
        >
          {tab === SideBarTab.ALERT ? (
            <BellFill className="h-6 w-6 p-px" />
          ) : (
            <Bell className="h-6 w-6 p-px" />
          )}
          <div className="absolute top-1.25 right-1.25">
            {alerts.unreadNotificationsCount > 0 && (
              <span className="flex size-1.75 rounded-full bg-brand" />
            )}
          </div>
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.PROFILE}
          activeWidth={language === Language.EN ? 94 : 78}
          name={t.sideBar.profile.tooltip}
          onClick={() => onTabChange(SideBarTab.PROFILE)}
        >
          {tab === SideBarTab.PROFILE ? (
            <ProfileFill className="h-6 w-6 p-[1.5px]" />
          ) : (
            <Profile className="h-6 w-6 p-[1.5px]" />
          )}
        </MobileBarTab>
      </MobileBarLayout>
    </section>
  );
});
