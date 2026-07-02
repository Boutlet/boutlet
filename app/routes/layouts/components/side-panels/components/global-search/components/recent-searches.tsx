import { XIcon } from 'lucide-react';

import { Button } from '~/components/ui/button';
import type { useRecentSearches } from '~/hooks/use-recent-search';
import useRootLoaderData from '~/hooks/use-root-loader-data';

interface Props {
  searches: ReturnType<typeof useRecentSearches>;
  directedSearch: (keyword: string) => void;
}

export default function RecentSearches({ searches, directedSearch }: Props) {
  const { t } = useRootLoaderData();

  return (
    <div className="space-y-1.5 px-3">
      <h4 className="text-sm text-muted-foreground/90">{t.sidePanel.recentSearches}</h4>
      <div className="flex flex-wrap gap-1">
        {searches.queries.slice(0, 8).map((query, i) => (
          <div key={i} className="mr-3 flex items-center justify-between gap-1">
            <p
              className="cursor-pointer py-0.5 font-medium wrap-break-word text-foreground/90"
              onClick={() => directedSearch(query)}
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  directedSearch(query);
                }
              }}
            >
              {query}
            </p>
            <Button
              variant="ghost"
              size="icon-xs-fit"
              onClick={() => searches.remove(query)}
            >
              <XIcon className="size-3 text-muted-foreground/80" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
