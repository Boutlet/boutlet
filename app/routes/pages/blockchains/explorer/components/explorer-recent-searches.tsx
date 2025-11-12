import { XIcon } from 'lucide-react';

import { Button } from '~/components/ui/button';
import type { useRecentSearches } from '~/hooks/use-recent-search';
import { truncateString } from '~/lib/utils';

import useExplorerLoaderData from '../hooks/use-explorer-loader-data';

interface Props {
  searches: ReturnType<typeof useRecentSearches>;
  directedSearch: (keyword: string) => void;
}

export default function ExplorerRecentSearches({ searches, directedSearch }: Props) {
  const { t } = useExplorerLoaderData();

  return (
    <div className="space-y-2">
      <h4 className="ml-6 text-sm text-foreground/70">{t.words.recentSearches}</h4>
      <ul className="rounded-xl bg-muted/30 p-2">
        {searches.queries.slice(0, 6).map((query, i) => (
          <li key={i} className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              className="grow-1 justify-start"
              onClick={() => directedSearch(query)}
            >
              <p className="font-medium text-foreground/90">
                {query.length > 32 ? truncateString(query, 16) : query}
              </p>
            </Button>
            <Button
              variant="ghost"
              size="icon-xs-fit"
              className="mr-1"
              onClick={() => searches.remove(query)}
            >
              <XIcon className="size-3 text-foreground/60" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
