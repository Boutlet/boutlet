import { memo } from 'react';

import { cn } from '~/lib/utils';

export default memo(function SidePanels() {
  // const { t } = useRootLoaderData();

  return (
    <section
      className={cn(
        'h-[calc(100vh-var(--header-m-h))] t:h-[calc(100vh-var(--header-t-h))] d:h-[calc(100vh-var(--header-d-h))]',
        'sticky top-(--header-m-h) right-0 z-50 t:top-(--header-t-h) d:top-(--header-d-h)',
        'hidden shrink-0 bg-background d:block',
      )}
    >
      <div className="w-100">1</div>
    </section>
  );
});
