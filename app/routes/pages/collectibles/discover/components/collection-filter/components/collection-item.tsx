import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { cn, toComma } from '~/lib/utils';
import useDiscoverLoaderData from '~/routes/pages/collectibles/discover/hooks/use-discover-loader-data';

import type { ClientCollection } from '../../../../types/collections';

interface Props {
  collection: ClientCollection;
  toggleSelect: (collection: ClientCollection) => void;
  selected?: boolean;
}

export default function CollectionItem({ collection, toggleSelect, selected }: Props) {
  const { t } = useDiscoverLoaderData();

  return (
    <Button
      variant="outline"
      size="lg"
      className={cn(
        'flex h-14 w-full cursor-pointer gap-5 bg-background transition-[background]',
        {
          'outline-1 outline-offset-[-1px]': selected,
        },
      )}
      onClick={() => toggleSelect(collection)}
    >
      <Avatar
        size="sm"
        src={collection.avatar}
        alt={collection.name}
        fallback={collection.name.substring(0, 2).toUpperCase()}
      />
      <div className="shrink-1 grow-1 space-y-0.5 overflow-hidden text-left">
        <p className="truncate overflow-hidden text-base font-semibold whitespace-nowrap">
          {collection.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {toComma(collection.totalSupply)}
          {t.words.items}
        </p>
      </div>
    </Button>
  );
}
