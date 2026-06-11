import { memo } from 'react';
import { FiSearch } from 'react-icons/fi';

import { DragScrollY } from '~/components/ui/drag-scroll';
import { LikeInput } from '~/components/ui/input';
import { Kbd } from '~/components/ui/kbd';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

import GlobalSearchDialog from './components/global-search/global-search-dialog';
import NewChannelsPanel from './components/new-channels/new-channels-panel';
import PanelFooter from './components/panel-footer';
import TrendingPostsPanel from './components/trending-posts/trending-posts-panel';

export default memo(function SidePanels() {
  const { t } = useRootLoaderData();
  const { open, handleOpenChange } = useGlobalSearchStore();

  const isDesktop = useDesktopQuery();

  return (
    <aside
      aria-label="Side panels"
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden shrink-0 d:block',
      )}
    >
      <div className="w-90 space-y-5 px-2 py-4">
        <div aria-label="Global search input">
          <LikeInput
            leadingIcon={<FiSearch className="h-4 w-4 text-muted-foreground" />}
            trailingIcon={
              <Kbd className="bg-input text-foreground/70 dark:bg-background">/</Kbd>
            }
            placeholder={t.header.globalSearch.search}
            placeholderClassName="text-foreground/70"
            className="h-10 rounded-xl bg-background/80 dark:bg-input"
            onClick={() => handleOpenChange(true)}
          />
        </div>

        <DragScrollY
          hoverShowScrollbar
          className="max-h-[calc(100vh-220px)]"
          containerClassName="gap-5 items-start pb-1"
        >
          <TrendingPostsPanel />
          <NewChannelsPanel />
        </DragScrollY>

        <PanelFooter />
      </div>

      {isDesktop && <GlobalSearchDialog open={open} onOpenChange={handleOpenChange} />}
    </aside>
  );
});
