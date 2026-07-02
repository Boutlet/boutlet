import { AnimatePresence, motion } from 'motion/react';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { Language } from '~/common/config';
import Bell from '~/components/svg/bell.svg?react';
import BellFill from '~/components/svg/bell-fill.svg?react';
import Channels from '~/components/svg/channels-solid.svg?react';
import ChannelsFill from '~/components/svg/channels-solid-fill.svg?react';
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
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { SideBarTab } from '~/stores/use-side-bar-store';

import UserPostsSheet from '../me/user-posts/user-posts-sheet';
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

const MOBILE_BAR_SLIDE_EASE: [number, number, number, number] = [0.25, 1, 0.5, 1];
const SCROLL_THRESHOLD = 4;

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
  const [barVisible, setBarVisible] = useState(true);
  const lastScrollTopRef = useRef(0);
  const rootEl = useRootScrollStore((s) => s.rootEl);

  useEffect(() => {
    if (!rootEl) return;
    lastScrollTopRef.current = rootEl.scrollTop;

    const handleScroll = () => {
      if (tab !== null) {
        setBarVisible(true);
        lastScrollTopRef.current = rootEl.scrollTop;
        return;
      }

      const scrollTop = rootEl.scrollTop;
      const lastScrollTop = lastScrollTopRef.current;
      const delta = scrollTop - lastScrollTop;

      if (scrollTop <= SCROLL_THRESHOLD) {
        setBarVisible(true);
      } else if (delta > SCROLL_THRESHOLD) {
        setBarVisible(false);
      } else if (delta < -SCROLL_THRESHOLD) {
        setBarVisible(true);
      }

      lastScrollTopRef.current = scrollTop;
    };

    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl, tab, location.pathname]);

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

  const showFeedBar = useMemo(() => {
    return (
      location.pathname.startsWith('/data-hub/') ||
      location.pathname.startsWith('/blockchains/')
    );
  }, [location.pathname]);

  useLayoutEffect(() => {
    if (!showFeedBar && tab === SideBarTab.FEED) {
      onTabChange(null);
    }
  }, [showFeedBar, tab, onTabChange]);

  return (
    <div
      className={cn(
        'fixed bottom-0 left-0 z-200 w-full overflow-hidden d:hidden',
        tab ? 'h-dvh' : 'h-12',
        { 'pointer-events-none': !barVisible && tab === null },
      )}
    >
      <motion.section
        aria-label="Mobile bottom bar"
        animate={{ y: barVisible || tab !== null ? '0%' : '100%' }}
        transition={{ duration: 0.2, ease: MOBILE_BAR_SLIDE_EASE }}
        className={cn(
          'box-content h-12 w-full bg-background',
          { 'h-dvh': tab },
          { 'pointer-events-none': !barVisible && tab === null },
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
              {showFeedBar && tab === SideBarTab.FEED && <Feed />}
              {tab === SideBarTab.ALERT && (
                <Notification scrollAreaClassName="h-[calc(100dvh-48px)]" />
              )}
              {tab === SideBarTab.PROFILE && <MobileProfile />}
            </motion.div>
          </AnimatePresence>
        </div>
        {/* 모바일 탭바 */}
        <MobileBarLayout
          className={cn('border-t', { 'bg-input': tab === SideBarTab.AI })}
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
          {!showFeedBar && (
            <MobileBarTab
              active={tab === SideBarTab.CHANNELS}
              activeWidth={language === 'en' ? 92 : language === 'ko' ? 76 : 92}
              name={t.sideBar.channels.tooltip}
              onClick={() => onTabChange(SideBarTab.CHANNELS)}
            >
              {tab === SideBarTab.CHANNELS ? (
                <ChannelsFill className="h-6 w-6 p-px" />
              ) : (
                <Channels className="h-6 w-6 p-px" />
              )}
            </MobileBarTab>
          )}
          {showFeedBar && (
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
          )}
          <MobileBarTab
            active={tab === SideBarTab.ALERT}
            activeWidth={language === 'en' ? 104 : language === 'ko' ? 78 : 88}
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
      </motion.section>
    </div>
  );
});
