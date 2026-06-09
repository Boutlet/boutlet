import { memo } from 'react';
import { FiSearch } from 'react-icons/fi';

import { LikeInput } from '~/components/ui/input';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

import GlobalSearchDialog from './components/global-search/global-search-dialog';
import NewChannelsPanel from './components/new-channels/new-channels-panel';
import PanelFooter from './components/panel-footer';
import TrendingPostsPanel from './components/trending-posts/trending-posts-panel';

export default memo(function MobileHome() {
  const { t } = useRootLoaderData();
  const { open, handleOpenChange } = useGlobalSearchStore();

  return (
    <div className={cn('block shrink-0 pt-4 pb-20 d:hidden')}>
      <div className="w-dvw space-y-5 px-0 py-4">
        <div className="px-5">
          <LikeInput
            leadingIcon={<FiSearch className="h-4 w-4 text-muted-foreground" />}
            placeholder={t.header.globalSearch.search}
            placeholderClassName="text-foreground/70"
            className="h-10 rounded-xl bg-background/80 dark:bg-input"
            onClick={() => handleOpenChange(true)}
          />
        </div>
        <TrendingPostsPanel />
        <NewChannelsPanel />

        <PanelFooter />
      </div>

      <GlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
    </div>
  );
});
