import { memo } from 'react';
import { FiSearch } from 'react-icons/fi';

import { LikeInput } from '~/components/ui/input';
import { Kbd } from '~/components/ui/kbd';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
import { useGlobalSearchStore } from '~/stores/use-global-search-store';

import GlobalSearchDialog from './components/global-search/global-search-dialog';

export default memo(function SidePanels() {
  const { t } = useRootLoaderData();
  const { open, handleOpenChange } = useGlobalSearchStore();

  return (
    <section
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden shrink-0 d:block',
      )}
    >
      <div className="w-90 p-4">
        <div>
          <LikeInput
            leadingIcon={<FiSearch className="h-4 w-4 text-muted-foreground" />}
            trailingIcon={
              <Kbd className="bg-input text-foreground/70 dark:bg-background">/</Kbd>
            }
            placeholder={t.header.globalSearch.search}
            placeholderClassName="text-foreground/70"
            className="bg-background/80 dark:bg-input"
            onClick={() => handleOpenChange(true)}
          />
        </div>
      </div>

      <GlobalSearchDialog open={open} onOpenChange={handleOpenChange} />
    </section>
  );
});
