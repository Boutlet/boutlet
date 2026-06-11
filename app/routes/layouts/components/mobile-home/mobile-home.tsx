import { memo } from 'react';
import { FiSearch } from 'react-icons/fi';

import { LikeInput } from '~/components/ui/input';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

import MobileGlobalSearchDialog from './components/global-search/mobile-global-search-dialog';
import MobilePanelFooter from './components/mobile-panel-footer';
import MobileNewChannelsPanel from './components/new-channels/mobile-new-channels-panel';
import MobileTrendingPostsPanel from './components/trending-posts/mobile-trending-posts-panel';

export default memo(function MobileHome() {
  const { t } = useRootLoaderData();
  const { open, handleOpenChange } = useGlobalSearchStore();
  const isDesktop = useDesktopQuery();

  return (
    <div aria-label="Mobile home" className="block shrink-0 pt-3 pb-40 d:hidden">
      <div className="w-dvw space-y-5 px-3 py-4 n:px-4">
        <div aria-label="Global search input" className="px-3 n:px-3.5">
          <LikeInput
            leadingIcon={<FiSearch className="h-4 w-4 text-muted-foreground" />}
            placeholder={t.header.globalSearch.placeholder}
            placeholderClassName="text-foreground/70"
            className="h-10 rounded-xl bg-background/80 dark:bg-input"
            onClick={() => handleOpenChange(true)}
          />
        </div>
        <MobileTrendingPostsPanel />
        <MobileNewChannelsPanel />

        <MobilePanelFooter />
      </div>

      {!isDesktop && (
        <MobileGlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
      )}
    </div>
  );
});
