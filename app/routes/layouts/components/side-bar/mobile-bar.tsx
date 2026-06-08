import { AnimatePresence, motion } from 'motion/react';
import { memo, useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { Language } from '~/common/config';
import Bell from '~/components/svg/bell.svg?react';
import BellFill from '~/components/svg/bell-fill.svg?react';
import Message from '~/components/svg/feed.svg?react';
import MessageFill from '~/components/svg/feed-fill.svg?react';
import Home from '~/components/svg/home.svg?react';
import HomeFill from '~/components/svg/home-fill.svg?react';
import Profile from '~/components/svg/profile.svg?react';
import ProfileFill from '~/components/svg/profile-fill.svg?react';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab } from '~/stores/use-side-bar-store';

import UserPostsSheet from '../me/user-posts/user-posts-sheet';
import Agent from './agent/agent';
import MobileBarTab from './components/motion/mobile-bar-button';
import MobileBarLayout from './components/motion/mobile-bar-layout';
import Feed from './feed/feed';
import Notification from './notification/notification';
import MobileProfile from './profile/mobile-profile';

const HOME_WIDTH = {
  members: {
    [Language.EN]: 94,
    [Language.KO]: 102,
    [Language.JA]: 96,
  },
  settings: {
    [Language.EN]: 94,
    [Language.KO]: 102,
    [Language.JA]: 96,
  },
  crypto: {
    [Language.EN]: 90,
    [Language.KO]: 98,
    [Language.JA]: 94,
  },
  erc8004: {
    [Language.EN]: 94,
    [Language.KO]: 102,
    [Language.JA]: 96,
  },
  collections: {
    [Language.EN]: 102,
    [Language.KO]: 86,
    [Language.JA]: 102,
  },
  collectibles: {
    [Language.EN]: 98,
    [Language.KO]: 80,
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
}

export default memo(function MobileBar({ tab, onTabChange }: Props) {
  const { t, pageName } = useRootLoaderData();
  const [language] = useLanguage();

  // 뒤로가기시 포스트 닫기
  const location = useLocation();
  const navigationType = useNavigationType();
  const { post, setPost } = useFeedStore();
  const [, setQueries] = useQueries<{ post?: string }>();
  useEffect(() => {
    if (navigationType === 'POP') {
      if (tab === SideBarTab.FEED && post) {
        setPost(null);
        setQueries((params) => {
          params.delete('post');
          return params;
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, navigationType]);

  return (
    <section
      className={cn(
        'fixed bottom-0 left-0 z-200 box-content h-12 w-full bg-background d:hidden',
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
            {tab === SideBarTab.FEED && <Feed />}
            {tab === SideBarTab.AI && <Agent />}
            {tab === SideBarTab.ALERT && (
              <Notification scrollAreaClassName="h-[calc(100dvh-48px)]" />
            )}
            {tab === SideBarTab.PROFILE && <MobileProfile />}
          </motion.div>
        </AnimatePresence>
      </div>
      {/* 모바일 탭바 */}
      <MobileBarLayout
        className={cn(
          (!tab || tab === SideBarTab.FEED) &&
            'border-t border-transparent shadow-[0_-1px_5px_var(--border)] dark:border-border! dark:shadow-none',
          { 'bg-input': tab === SideBarTab.AI },
        )}
      >
        <MobileBarTab
          active={tab === null}
          activeWidth={HOME_WIDTH[pageName]?.[language] ?? HOME_WIDTH.default[language]}
          name={t.navigation[pageName] || t.navigation.mobileRoot}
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
        {/* <MobileBarTab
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
        </MobileBarTab> */}
        <MobileBarTab
          active={tab === SideBarTab.ALERT}
          activeWidth={language === 'en' ? 86 : language === 'ko' ? 78 : 86}
          name={t.sideBar.notifications.tooltip}
          onClick={() => onTabChange(SideBarTab.ALERT)}
          className="relative"
        >
          {tab === SideBarTab.ALERT ? (
            <BellFill className="h-6 w-6 p-px" />
          ) : (
            <Bell className="h-6 w-6 p-px" />
          )}
          <div className="absolute top-1.25 right-1.25">
            {/* {alerts.unreadNotificationsCount > 0 && (
              <span className="flex size-1.75 rounded-full bg-brand" />
            )} */}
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

      {/* 유저 포스트 시트 */}
      <UserPostsSheet />
    </section>
  );
});
