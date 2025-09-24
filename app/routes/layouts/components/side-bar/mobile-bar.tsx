import { AnimatePresence, motion } from 'motion/react';

import { Language } from '~/common/config';
import type { ClientSocial } from '~/common/types';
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
import type useAi from '~/hooks/use-ai/use-ai';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { SideBarTab } from '~/stores/use-side-bar-store';

import MobileAi from './ai/mobile-ai';
import MobileAlerts from './alerts/mobile-alerts';
import MobileFeed from './feed/mobile-feed';
import MobileBarTab from './motion/mobile-bar-button';
import MobileBarLayout from './motion/mobile-bar-layout';
import MobileProfile from './profile/mobile-profile';

const HOME_WIDTH = {
  crypto: {
    [Language.EN]: 90,
    [Language.KO]: 94,
  },
  discover: {
    [Language.EN]: 98,
    [Language.KO]: 80,
  },
  collections: {
    [Language.EN]: 102,
    [Language.KO]: 86,
  },
  default: {
    [Language.EN]: 90,
    [Language.KO]: 80,
  },
};

interface Props {
  tab: SideBarTab | null;
  onTabChange: (tab: SideBarTab | null) => void;
  ai: ReturnType<typeof useAi>;
  social: ClientSocial | null;
  onSocialChange: (social: ClientSocial | null) => void;
}

export default function MobileBar({
  tab,
  onTabChange,
  ai,
  social,
  onSocialChange,
}: Props) {
  const { t, pageName } = useRootLoaderData();
  const [language] = useLanguage();

  return (
    <section
      className={cn(
        'fixed bottom-0 left-0 z-200 h-12 w-full bg-background shadow-[0_-1px_5px_var(--border)] d:hidden dark:shadow-none',
        { 'h-[100dvh]': tab },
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
            {tab === SideBarTab.AI && <MobileAi ai={ai} />}
            {tab === SideBarTab.FEED && (
              <MobileFeed social={social} onSocialChange={onSocialChange} />
            )}
            {tab === SideBarTab.ALERT && <MobileAlerts />}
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
            <HomeFill className="h-6 w-6 p-[1px]" />
          ) : (
            <Home className="h-6 w-6 p-[1px]" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.AI}
          name={t.sideBar.ai.tooltip}
          onClick={() => onTabChange(SideBarTab.AI)}
        >
          {tab === SideBarTab.AI ? (
            <AiSparkleFill className="h-6 w-6 p-[1px]" />
          ) : (
            <AiSparkle className="h-6 w-6 p-[1px]" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.FEED}
          activeWidth={language === Language.EN ? 84 : 76}
          name={t.sideBar.feed.tooltip}
          onClick={() => onTabChange(SideBarTab.FEED)}
        >
          {tab === SideBarTab.FEED ? (
            <MessageFill className="h-6 w-6 p-[1px]" />
          ) : (
            <Message className="h-6 w-6 p-[1px]" />
          )}
        </MobileBarTab>
        <MobileBarTab
          active={tab === SideBarTab.ALERT}
          activeWidth={language === Language.EN ? 86 : 78}
          name={t.sideBar.alerts.tooltip}
          onClick={() => onTabChange(SideBarTab.ALERT)}
        >
          {tab === SideBarTab.ALERT ? (
            <BellFill className="h-6 w-6 p-[1px]" />
          ) : (
            <Bell className="h-6 w-6 p-[1px]" />
          )}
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
}
